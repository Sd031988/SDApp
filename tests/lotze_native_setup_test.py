import importlib.util
import pathlib
import unittest
from unittest.mock import patch, Mock

path = pathlib.Path(__file__).resolve().parents[1] / "agent" / "native-local-setup.py"
spec = importlib.util.spec_from_file_location("native_setup", path)
native = importlib.util.module_from_spec(spec)
spec.loader.exec_module(native)


class SetupTests(unittest.TestCase):
    def test_conservative_model_selection(self):
        self.assertEqual(native.recommend(32, 18, 30), "qwen3.5:9b")
        self.assertEqual(native.recommend(16, 8, 8), "qwen3.5:4b")
        self.assertEqual(native.recommend(8, 4, 6), "qwen3.5:2b")
        self.assertEqual(native.recommend(6, 3, 4), "qwen3.5:0.8b")
        self.assertIsNone(native.recommend(4, 2, 100))

    def test_installed_model_does_not_need_download_space(self):
        self.assertEqual(native.recommend(16, 9, 0, ["qwen3.5:4b"]), "qwen3.5:4b")

    def test_no_install_without_confirmation(self):
        with patch.object(native, "inspect") as inspect:
            with self.assertRaises(PermissionError):
                native.setup(False, "qwen3.5:4b")
            inspect.assert_not_called()

    def test_changed_recommendation_stops(self):
        with patch.object(native, "inspect", return_value={"supported": True, "recommended": "qwen3.5:2b"}):
            with self.assertRaises(RuntimeError):
                native.setup(True, "qwen3.5:4b")

    def test_only_supported_local_tags(self):
        with patch.object(native, "list_command", return_value=Mock(stdout="NAME ID SIZE\nqwen3.5:4b abc 4GB\nglm-5.3:cloud def -\nother:latest xyz 1GB")):
            self.assertEqual(native.installed_models("ollama"), ["qwen3.5:4b"])

    def test_environment_uses_loopback(self):
        with patch.dict(native.os.environ, {"OLLAMA_HOST": "https://example.com"}):
            env = native.local_environment()
            self.assertEqual(env["OLLAMA_HOST"], "127.0.0.1:11434")
            self.assertEqual(env["OLLAMA_NO_CLOUD"], "1")

    def test_installed_model_reused(self):
        state = {"supported": True, "recommended": "qwen3.5:4b"}
        with patch.object(native, "inspect", return_value=state), patch.object(native, "ollama_executable", return_value="ollama"), patch.object(native, "installed_models", return_value=["qwen3.5:4b"]), patch.object(native, "memory_windows", return_value=(16, 9)), patch.object(native, "disk_space", return_value=10), patch.object(native, "pull_model") as run:
            self.assertEqual(native.setup(True, "qwen3.5:4b"), {"model": "qwen3.5:4b", "downloaded_or_present": True, "inference_verified": False})
            run.assert_not_called()

    def test_pull_only_confirmed_model(self):
        state = {"supported": True, "recommended": "qwen3.5:4b"}
        with patch.object(native, "inspect", return_value=state), patch.object(native, "ollama_executable", return_value="ollama"), patch.object(native, "installed_models", side_effect=[[], ["qwen3.5:4b"]]), patch.object(native, "memory_windows", return_value=(16, 9)), patch.object(native, "disk_space", return_value=10), patch.object(native, "pull_model") as run:
            self.assertEqual(native.setup(True, "qwen3.5:4b")["model"], "qwen3.5:4b")
            run.assert_called_once_with("qwen3.5:4b")

    def test_non_windows_reports_unsupported(self):
        with patch.object(native.platform, "system", return_value="Linux"):
            self.assertFalse(native.inspect()["supported"])

    def test_existing_smaller_model_is_reused(self):
        self.assertEqual(native.recommend(32, 18, 30, ["qwen3.5:4b"]), "qwen3.5:4b")

    def test_install_space_is_reserved(self):
        self.assertIsNone(native.recommend(16, 9, 12, (), False, 30))
        self.assertEqual(native.recommend(16, 9, 20, (), False, 30), "qwen3.5:4b")
        self.assertIsNone(native.recommend(32, 18, 50, (), False, 11))

    def test_unapproved_command_rejected_before_subprocess(self):
        with patch.object(native.subprocess, "run") as run:
            with self.assertRaises(ValueError):
                native.pull_model("not-an-approved-model")
            run.assert_not_called()

    def test_concurrent_setup_is_rejected(self):
        with native.SETUP_LOCK:
            with self.assertRaisesRegex(RuntimeError, "bereits"):
                native.setup(True, "qwen3.5:4b")

    def test_package_terms_require_explicit_consent(self):
        with patch.object(native, "inspect", return_value={"supported": True, "recommended": "qwen3.5:4b"}), patch.object(native, "ollama_executable", return_value=None), patch.object(native, "install_ollama") as install:
            with self.assertRaises(PermissionError):
                native.setup(True, "qwen3.5:4b")
            install.assert_not_called()

    def test_pull_uses_fixed_arguments_without_shell(self):
        with patch.object(native, "ollama_executable", return_value="C:/Ollama/ollama.exe"), patch.object(native.subprocess, "run") as run:
            native.pull_model("qwen3.5:4b")
            self.assertEqual(run.call_args.args[0], ["C:/Ollama/ollama.exe", "pull", "qwen3.5:4b"])
            self.assertFalse(run.call_args.kwargs["shell"])

    def test_winget_fixed_arguments_and_noninteractive(self):
        with patch.object(native, "winget_executable", return_value="C:/WindowsApps/winget.exe"), patch.object(native.subprocess, "run") as run:
            native.install_ollama()
            self.assertEqual(run.call_args.args[0], ["C:/WindowsApps/winget.exe", "install", "--id", "Ollama.Ollama", "--exact", "--source", "winget", "--accept-source-agreements", "--accept-package-agreements", "--disable-interactivity"])
            self.assertFalse(run.call_args.kwargs["shell"])


if __name__ == "__main__":
    unittest.main()
