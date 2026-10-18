"""FusionBridge operations. Reloaded by `fusion reload` without restarting Fusion.

Every op runs on Fusion's main thread (called from the CustomEvent handler).
Signature: op(app, session, req) -> JSON-serialisable value.
"""
import adsk.core
import adsk.fusion
import contextlib
import inspect
import io
import json
import os
import re
from types import FunctionType, ModuleType

BRIDGE_VERSION = "0.2.0"  # keep in sync with package.json; `fusionctl doctor` compares them


def _design(app):
    return adsk.fusion.Design.cast(app.activeProduct)


def _end_active_command(app):
    ui = app.userInterface
    if ui.activeCommand != "SelectCommand":
        ui.commandDefinitions.itemById("SelectCommand").execute()


def _orientation(app):
    o = app.preferences.generalPreferences.defaultModelingOrientation
    return {adsk.core.DefaultModelingOrientations.YUpModelingOrientation: "Y-up",
            adsk.core.DefaultModelingOrientations.ZUpModelingOrientation: "Z-up"}.get(o, str(o))


def _base_globals(app):
    d = _design(app)
    return {
        "adsk": adsk,
        "app": app,
        "ui": app.userInterface,
        "design": d,
        "root": d.rootComponent if d else None,
        "mm": lambda v: v / 10.0,  # API lengths are in cm
        "P": adsk.core.Point3D.create,
        "V": adsk.core.ValueInput.createByReal,
        "VS": adsk.core.ValueInput.createByString,
    }


def op_ping(app, session, req):
    d = _design(app)
    doc = app.activeDocument
    return {
        "version": app.version,
        "user": app.currentUser.userName if app.currentUser else None,
        "document": doc.name if doc else None,
        "design_type": ("parametric" if d and d.designType == adsk.fusion.DesignTypes.ParametricDesignType
                        else ("direct" if d else None)),
        "units": d.fusionUnitsManager.defaultLengthUnits if d else None,
        "orientation": _orientation(app),
        "bridge": BRIDGE_VERSION,
    }


def _script_traceback(exc, filename):
    """Traceback limited to the user's script frames, plus the exception line."""
    import traceback
    te = traceback.TracebackException.from_exception(exc)
    frames = [f for f in te.stack if f.filename == filename]
    lines = ["Traceback (script frames only):\n"] + traceback.StackSummary.from_list(frames).format()
    return "".join(lines + list(te.format_exception_only()))


def op_exec(app, session, req):
    _end_active_command(app)
    g = session.setdefault("g", {})
    g.update(_base_globals(app))
    g.pop("result", None)
    d = _design(app)
    atomic = bool(req.get("atomic")) and d is not None and d.designType == adsk.fusion.DesignTypes.ParametricDesignType
    n0 = d.timeline.count if atomic else None
    filename = req.get("filename", "<fusion-cli>")
    import linecache
    # Register the source so tracebacks can show the failing line, also for inline `exec` code.
    linecache.cache[filename] = (len(req["code"]), None, req["code"].splitlines(True), filename)
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            exec(compile(req["code"], filename, "exec"), g)
    except Exception as exc:
        removed = []
        if atomic:
            # Roll back everything this script added to the timeline, newest first.
            for i in range(d.timeline.count - 1, n0 - 1, -1):
                it = d.timeline.item(i)
                removed.append(it.name)
                ent = it.entity
                if ent is not None:
                    ent.deleteMe()
        # Returned, not raised: the CLI reports it as a script failure (exit 1) without bridge frames.
        return {"stdout": buf.getvalue(), "error": _script_traceback(exc, filename),
                "rolled_back": removed if atomic else None}
    app.activeViewport.refresh()
    res = g.get("result")
    try:
        json.dumps(res)
    except TypeError:
        res = repr(res)
    return {"stdout": buf.getvalue(), "result": res}


def op_reset(app, session, req):
    session.pop("g", None)
    return {"reset": True}


def op_new(app, session, req):
    _end_active_command(app)
    doc = app.documents.add(adsk.core.DocumentTypes.FusionDesignDocumentType)
    d = _design(app)
    d.designType = adsk.fusion.DesignTypes.ParametricDesignType
    d.fusionUnitsManager.distanceDisplayUnits = adsk.fusion.DistanceUnits.MillimeterDistanceUnits
    session.pop("g", None)
    return {"document": doc.name, "orientation": _orientation(app)}


_VIEWS = {
    "iso": "IsoTopRightViewOrientation", "iso-bottom": "IsoBottomRightViewOrientation",
    "front": "FrontViewOrientation", "back": "BackViewOrientation",
    "top": "TopViewOrientation", "bottom": "BottomViewOrientation",
    "left": "LeftViewOrientation", "right": "RightViewOrientation",
}


def op_screenshot(app, session, req):
    vp = app.activeViewport
    view = req.get("view")
    if view:
        cam = vp.camera
        cam.viewOrientation = getattr(adsk.core.ViewOrientations, _VIEWS[view])
        cam.isFitView = True
        vp.camera = cam
    if view or req.get("fit", True):
        vp.fit()
    vp.refresh()
    path = os.path.expanduser(req["path"])
    ok = vp.saveAsImageFile(path, int(req.get("width", 1280)), int(req.get("height", 960)))
    return {"path": path, "ok": ok}


def op_export(app, session, req):
    d = _design(app)
    em = d.exportManager
    path = os.path.expanduser(req["path"])
    ext = os.path.splitext(path)[1].lower()
    root = d.rootComponent
    if ext in (".step", ".stp"):
        opts = em.createSTEPExportOptions(path, root)
    elif ext == ".stl":
        opts = em.createSTLExportOptions(root, path)
        opts.meshRefinement = adsk.fusion.MeshRefinementSettings.MeshRefinementHigh
    elif ext == ".3mf":
        opts = em.createC3MFExportOptions(root, path)  # named C3MF in the API
    elif ext == ".f3d":
        opts = em.createFusionArchiveExportOptions(path, root)
    else:
        raise ValueError("unsupported extension: " + ext)
    ok = em.execute(opts)
    return {"path": path, "ok": ok, "bytes": os.path.getsize(path) if os.path.exists(path) else 0}


def op_params(app, session, req):
    d = _design(app)
    if req.get("set"):
        out = {}
        for name, expr in req["set"].items():
            p = d.allParameters.itemByName(name)
            if p is None:
                d.userParameters.add(name, adsk.core.ValueInput.createByString(expr), "mm", "")
            else:
                p.expression = expr
            out[name] = d.allParameters.itemByName(name).expression
        return {"set": out}
    um = d.unitsManager
    return [
        {"name": p.name, "expression": p.expression, "value": p.value, "unit": p.unit,
         "display": um.formatInternalValue(p.value, p.unit, True) if p.unit else str(round(p.value, 6)),
         "user": p.objectType.endswith("UserParameter")}
        for p in d.allParameters
    ]


def op_timeline(app, session, req):
    d = _design(app)
    if d.designType != adsk.fusion.DesignTypes.ParametricDesignType:
        return {"error": "direct-modeling design has no timeline"}
    # adsk.fusion.FeatureHealthStates (checked live on 2705.1.30)
    health = {0: "ok", 1: "warning", 2: "error", 3: "suppressed", 4: "rolled back", 5: "unknown"}
    out = []
    for i in range(d.timeline.count):
        it = d.timeline.item(i)
        ent = it.entity
        out.append({
            "index": i,
            "name": it.name,
            "type": ent.objectType.split("::")[-1] if ent else None,
            "health": health.get(it.healthState, str(it.healthState)),
            "message": it.errorOrWarningMessage or None,
            "suppressed": it.isSuppressed,
        })
    return out


def op_bodies(app, session, req):
    """Bodies in WORLD coordinates: root bodies plus occurrence proxies (moved occurrences report correctly)."""
    d = _design(app)
    out = []
    sources = [(d.rootComponent.name, None, d.rootComponent.bRepBodies)]
    sources += [(o.component.name, o.fullPathName, o.bRepBodies) for o in d.rootComponent.allOccurrences]
    for comp_name, occ_path, bodies in sources:
        for b in bodies:
            bb = b.boundingBox
            out.append({
                "component": comp_name, "occurrence": occ_path, "body": b.name,
                "solid": b.isSolid, "visible": b.isVisible,
                "volume_mm3": round(b.volume * 1000, 3), "area_mm2": round(b.area * 100, 3),
                "bbox_min_mm": [round(v * 10, 3) for v in (bb.minPoint.x, bb.minPoint.y, bb.minPoint.z)],
                "bbox_size_mm": [round((bb.maxPoint.x - bb.minPoint.x) * 10, 3),
                                 round((bb.maxPoint.y - bb.minPoint.y) * 10, 3),
                                 round((bb.maxPoint.z - bb.minPoint.z) * 10, 3)],
                "faces": b.faces.count, "edges": b.edges.count, "shells": b.shells.count,
            })
    return out


def op_interference(app, session, req):
    """Pairwise interference between all visible solid bodies (volumes in mm3)."""
    d = _design(app)
    bodies = adsk.core.ObjectCollection.create()
    for occ in [None] + list(d.rootComponent.allOccurrences):
        src = d.rootComponent.bRepBodies if occ is None else occ.bRepBodies
        for b in src:
            if b.isSolid and b.isVisible:
                bodies.add(b)
    if bodies.count < 2:
        return {"bodies": bodies.count, "interferences": []}
    inp = d.createInterferenceInput(bodies)
    inp.areCoincidentFacesIncluded = False
    res = d.analyzeInterference(inp)
    return {"bodies": bodies.count, "interferences": [
        {"a": r.entityOne.name, "b": r.entityTwo.name, "volume_mm3": round(r.interferenceBody.volume * 1000, 4)}
        for r in res]}


def op_undo(app, session, req):
    """Delete the last N timeline items. Fusion's UndoCommand does not undo API edits made from
    the bridge's custom event (verified on 2705.1.30: the command 'succeeds' and nothing changes),
    so this works on the timeline directly and reports exactly what it removed."""
    _end_active_command(app)
    d = _design(app)
    if d is None or d.designType != adsk.fusion.DesignTypes.ParametricDesignType:
        raise RuntimeError("undo needs a parametric design (it removes timeline items)")
    n = int(req.get("n", 1))
    tl = d.timeline
    if tl.markerPosition < tl.count:
        raise RuntimeError("the timeline marker is not at the end; move it to the end first")
    if n > tl.count:
        raise RuntimeError("only %d timeline item(s) exist" % tl.count)
    removed = []
    for i in range(tl.count - 1, tl.count - 1 - n, -1):
        it = tl.item(i)
        removed.append(it.name)
        ent = it.entity
        if ent is None or not ent.deleteMe():
            raise RuntimeError("could not delete %r; removed so far: %s" % (it.name, removed[:-1]))
    app.activeViewport.refresh()
    return {"removed": removed, "timeline_count": tl.count}


def op_save(app, session, req):
    doc = app.activeDocument
    if not doc.isSaved and req.get("name"):
        folder = app.data.activeProject.rootFolder
        return {"saved_as": doc.saveAs(req["name"], folder, req.get("description", ""), "")}
    return {"saved": doc.save(req.get("description", "fusion-cli save"))}


# --- API documentation search, adapted from Autodesk's FusionMCPSample
# (github.com/AutodeskFusion360/FusionMCPSample, tools/get_api_documentation.py, MIT).

def _short(member, name):
    doc = member.__doc__ or ""
    return {"name": name, "doc": doc[:doc.find(".")].strip() if "." in doc else doc.strip()}


def _class_doc(cls, ns):
    props, funcs = [], []
    for name, m in cls.__dict__.items():
        if name.startswith("_") or name in ("thisown", "cast"):
            continue
        if isinstance(m, property):
            props.append(_short(m, name))
        elif isinstance(m, FunctionType):
            funcs.append(_short(m, name))
    return {"type": "class", "name": "adsk.%s.%s" % (ns, cls.__name__), "doc": cls.__doc__,
            "properties": props, "functions": funcs}


def _member_doc(cls, ns, name, m):
    out = {"name": "adsk.%s.%s.%s" % (ns, cls.__name__, name), "doc": m.__doc__}
    if isinstance(m, property):
        out["type"] = "property"
        out["readonly"] = m.fset is None
    else:
        out["type"] = "function"
        sig = str(inspect.signature(m)).replace("(self, ", "(").replace("(self)", "()")
        sig = re.sub(r"adsk\.core\.Ptr<([^>]+)>", r"\1", sig.replace("'", "").replace("::", "."))
        out["signature"] = sig
    return out


def op_apidoc(app, session, req):
    """Search classes/members of the live adsk API. term: 'ExtrudeFeatures', 'fusion.ExtrudeFeatures.createInput',
    'createInput'; kind: class|member|text|all."""
    import adsk as _adsk
    term = req["term"].strip()
    kind = req.get("kind", "all")
    limit = int(req.get("limit", 5))
    t = term[5:] if term.lower().startswith("adsk.") else term
    parts = t.split(".")
    ns_f = cls_f = None
    if len(parts) == 3:
        ns_f, cls_f, t = parts
    elif len(parts) == 2:
        if parts[0].lower() in ("core", "fusion", "cam", "drawing", "volume"):
            ns_f, t = parts
        else:
            cls_f, t = parts
    tl = t.lower()
    exact, partial = [], []
    for ns, mod in _adsk.__dict__.items():
        if ns.startswith("_") or not isinstance(mod, ModuleType) or (ns_f and ns_f.lower() != ns):
            continue
        for cname, cls in mod.__dict__.items():
            if cname.startswith("_") or not isinstance(cls, type) or (cls_f and cls_f.lower() != cname.lower()):
                continue
            cl = cname.lower()
            if kind in ("class", "all") and not cls_f:
                if tl == cl:
                    exact.append(_class_doc(cls, ns))
                elif tl in cl:
                    partial.append({"type": "class", "name": "adsk.%s.%s" % (ns, cname)})
            if kind == "text" and tl in (cls.__doc__ or "").lower():
                partial.append({"type": "class", "name": "adsk.%s.%s" % (ns, cname)})
            if kind in ("member", "all", "text"):
                for mname, m in cls.__dict__.items():
                    if mname.startswith("_") or mname in ("thisown", "cast") or not isinstance(m, (property, FunctionType)):
                        continue
                    ml = mname.lower()
                    if kind == "text":
                        if tl in (m.__doc__ or "").lower():
                            partial.append({"type": "member", "name": "adsk.%s.%s.%s" % (ns, cname, mname)})
                    elif tl == ml:
                        exact.append(_member_doc(cls, ns, mname, m))
                    elif tl in ml and len(partial) < 200:
                        partial.append({"type": "member", "name": "adsk.%s.%s.%s" % (ns, cname, mname)})
    return {"exact": exact[:limit], "partial": partial[:max(limit * 6, 30)],
            "hint": "narrow with 'Class.member' or 'fusion.Class'; preview-state classes may change between releases"}


OPS = {
    "ping": op_ping, "exec": op_exec, "reset": op_reset, "new": op_new,
    "screenshot": op_screenshot, "export": op_export, "params": op_params,
    "timeline": op_timeline, "bodies": op_bodies, "interference": op_interference,
    "undo": op_undo, "save": op_save, "apidoc": op_apidoc,
}
