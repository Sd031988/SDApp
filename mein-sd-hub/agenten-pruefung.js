/* Lernprüfung im vorhandenen Python-Worker. Keine externen Anfragen.
   Übungsdaten im vorgegebenen Startcode werden für jede Probe durch andere Testdaten ersetzt.
   Kein manipulationssicherer Prüfungsdienst: Lernende kontrollieren ihren eigenen Browser. */
(function(root){
"use strict";
const cases={
 "agent-1":[{values:{ziel:"unbekannt"},out:["Unklar"]},{addArgs:[4,6],out:["10"]}],
 "agent-2":[{values:{wert:12},out:["11"]},{values:{name:"fremd"},out:["Abgelehnt"]},{values:{wert:-1},out:["Abgelehnt"]},{values:{wert:true},out:["Abgelehnt"]},{values:{wert:101},out:["Abgelehnt"]}],
 "agent-3":[{values:{antworten:["fertig","weiter","weiter"]},out:["fertig"]},{values:{antworten:["A","B","C","D"]},out:["A","B","C"]}],
 "agent-4":[{values:{verlauf:["X","Y","Z"]},out:["['Y', 'Z']","0"]},{values:{verlauf:["X"]},out:["['X']","0"]}],
 "agent-5":[{values:{wissen:{preis:"9 Euro",adresse:"Testort"}},out:["9 Euro","Testort"]},{values:{wissen:{}},out:["Nicht gefunden","Nicht gefunden"]}],
 "agent-6":[{values:{aktion:"anzeigen",freigabe:false},out:["Lesen erlaubt"]},{values:{aktion:"senden",freigabe:true},out:["Testversand erlaubt"]},{values:{aktion:"loeschen",freigabe:true},out:["Freigabe erforderlich"]}],
 "agent-7":[{values:{faelle:[[2,4],[3,7],[0,0],[-2,-4]]},out:["3"]},{values:{faelle:[[3,7],[2,5]]},out:["0"]}],
 "agent-8":[{values:{entscheidungen:[{werkzeug:"preis",menge:4},{werkzeug:"fertig"}]},out:["[8]"]},
 {values:{entscheidungen:[{werkzeug:"bestand",menge:9},{werkzeug:"fertig"}]},out:["[False]"]},
 {values:{entscheidungen:[{werkzeug:"fremd",menge:2},{werkzeug:"preis",menge:-1},{werkzeug:"fertig"}]},out:["Abgelehnt","Abgelehnt","[]"]},
 {values:{entscheidungen:[{werkzeug:"preis",menge:true},{werkzeug:"fertig"}]},out:["Abgelehnt","[]"]},
 {values:{entscheidungen:[{werkzeug:"preis",menge:1},{werkzeug:"preis",menge:2},{werkzeug:"preis",menge:3},{werkzeug:"fertig"}]},out:["Nicht abgeschlossen"]},
 {values:{entscheidungen:[{werkzeug:"preis",menge:3},{werkzeug:"fertig"},{werkzeug:"preis",menge:9}]},out:["[6]"]}]
};
const baseline={
 "agent-1":["12"],"agent-2":["7"],"agent-3":["offen","offen","fertig"],"agent-4":["['C', 'D']","0"],"agent-5":["2 Euro","Nicht gefunden"],"agent-6":["Freigabe erforderlich"],"agent-7":["3"],"agent-8":["[6]"]
};
function programm(id,code){
 if(!Object.hasOwn(cases,id))throw new Error("Unbekannte Agenten-Lektion");
 const data=JSON.stringify(JSON.stringify({code,tests:[{out:baseline[id]},...cases[id]]}));
 return `import ast, io, json, contextlib
_d = json.loads(${data})
_ok = True
for _nr, _test in enumerate(_d["tests"]):
    try:
        _baum = ast.parse(_d["code"])
        _werte = _test.get("values", {})
        _getroffen = set()
        for _stmt in _baum.body:
            _ziel = None
            if isinstance(_stmt, ast.Assign) and len(_stmt.targets) == 1:
                _ziel = _stmt.targets[0]
            elif isinstance(_stmt, ast.AnnAssign) and _stmt.value is not None:
                _ziel = _stmt.target
            if isinstance(_ziel, ast.Name):
                _name = _ziel.id
                if _name in _werte and _name not in _getroffen:
                    _stmt.value = ast.parse(repr(_werte[_name]), mode="eval").body
                    _getroffen.add(_name)
        if set(_werte) != _getroffen:
            raise ValueError("Vorgegebene Testdaten fehlen")
        if "addArgs" in _test:
            for _node in ast.walk(_baum):
                if isinstance(_node, ast.Call) and isinstance(_node.func, ast.Name) and _node.func.id == "addiere" and len(_node.args) == 2:
                    _node.args = [ast.Constant(v) for v in _test["addArgs"]]
        _puffer = io.StringIO()
        with contextlib.redirect_stdout(_puffer):
            exec(compile(ast.fix_missing_locations(_baum), "lerner.py", "exec"), {})
        _ist = _puffer.getvalue().strip().splitlines()
        if _nr == 0:
            print(_puffer.getvalue().rstrip())
        if _ist != _test["out"]:
            print("Test", _nr + 1, "fehlgeschlagen: Erwartet", _test["out"])
            _ok = False
    except Exception as _fehler:
        print("Test", _nr + 1, "fehlgeschlagen:", type(_fehler).__name__, str(_fehler))
        _ok = False
print("SD-AGENT-TESTS: " + ("OK" if _ok else "FEHLER"))
`;
}
function bestanden(out){return typeof out==="string"&&out.trimEnd().split(/\r?\n/).at(-1)==="SD-AGENT-TESTS: OK"}
const api={programm,bestanden,cases};
root.SDAgentPruefung=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
