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
        with patch.object(native, "run_command", return_value=Mock(stdout="NAME ID SIZE\nqwen3.5:4b abc 4GB\nglm-5.3:cloud def -\nother:latest xyz 1GB")):
            self.assertEqual(native.installed_models("ollama"), ["qwen3.5:4b"])

    def test_environment_uses_loopback(self):
        with patch.dict(native.os.environ, {"OLLAMA_HOST": "https://example.com"}):
            env = native.local_environment()
            self.assertEqual(env["OLLAMA_HOST"], "127.0.0.1:11434")
            self.assertEqual(env["OLLAMA_NO_CLOUD"], "1")

    def test_installed_model_reused(self):
        state = {"supported": True, "recommended": "qwen3.5:4b"}
        with patch.object(native, "inspect", return_value=state), patch.object(native, "ollama_executable", return_value="ollama"), patch.object(native, "installed_models", return_value=["qwen3.5:4b"]), patch.object(native, "run_command") as run:
            self.assertEqual(native.setup(True, "qwen3.5:4b"), {"model": "qwen3.5:4b", "downloaded_or_present": True, "inference_verified": False})
            run.assert_not_called()

    def test_pull_only_confirmed_model(self):
        state = {"supported": True, "recommended": "qwen3.5:4b"}
        with patch.object(native, "inspect", return_value=state), patch.object(native, "ollama_executable", return_value="ollama"), patch.object(native, "installed_models", side_effect=[[], ["qwen3.5:4b"]]), patch.object(native, "run_command") as run:
            self.assertEqual(native.setup(True, "qwen3.5:4b")["model"], "qwen3.5:4b")
            run.assert_called_once_with(["ollama", "pull", "qwen3.5:4b"], 7200)

    def test_non_windows_reports_unsupported(self):
        with patch.object(native.platform, "system", return_value="Linux"):
            self.assertFalse(native.inspect()["supported"])


if __name__ == "__main__":
    unittest.main()
