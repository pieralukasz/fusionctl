# pyright: reportUndefinedVariable=false
# Step 9: the arbor and three hands, each its own component, all pointing at 12 (+Y).
# Layers in Z with hand_gap of air: hour, minute, second. Hour and minute hubs have a
# 1.0 mm bore around the 0.8 mm arbor; the second hand caps it 0.1 mm above its top.
FO = adsk.fusion.FeatureOperations
DO = adsk.fusion.DimensionOrientations
LAYERS = {  # bottom face of each hand, above the dial top (markers are 0.3 mm high)
    "Hour hand": "dial_z + 0.3 mm + hand_gap",
    "Minute hand": "dial_z + 0.3 mm + 2 * hand_gap + hand_t",
    "Second hand": "dial_z + 0.3 mm + 3 * hand_gap + 2 * hand_t",
}

def component(name):
    occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create())
    occ.component.name = name
    return occ.component

def plane(comp, expr, name):
    pi = comp.constructionPlanes.createInput()
    pi.setByOffset(comp.xYConstructionPlane, VS(expr))
    p = comp.constructionPlanes.add(pi)
    p.name = name
    return p

def circle(sk, r, d_expr):
    c = sk.sketchCurves.sketchCircles.addByCenterRadius(P(0, 0, 0), r)
    sk.geometricConstraints.addCoincident(c.centerSketchPoint, sk.originPoint)
    sk.sketchDimensions.addDiameterDimension(c, P(r + mm(1), r + mm(1), 0)).parameter.expression = d_expr
    return c

def hand(name, hub_r, bore, half_w, length_expr, tail):
    comp = component(name)
    pl = plane(comp, LAYERS[name], name + " plane")
    sk = comp.sketches.add(pl)
    sk.name = name + " hub circle"
    circle(sk, hub_r, f"{round(2 * hub_r * 10, 3)} mm")
    if bore:
        circle(sk, mm(0.5), "1 mm")
    hub_profile = max(sk.profiles, key=lambda p: p.areaProperties().area)
    ext = comp.features.extrudeFeatures.addSimple(hub_profile, VS("hand_t"), FO.NewBodyFeatureOperation)
    ext.name = name + " hub"
    body = ext.bodies.item(0)
    body.name = name
    # blade: a lancet from the hub (outside the bore) to the tip; the tip is dimensioned to length_expr
    bs = comp.sketches.add(pl)
    bs.name = name + " blade outline"
    L = comp.parentDesign.userParameters.itemByName(length_expr).value
    y0 = -tail if tail else mm(0.8)
    pts = [P(-half_w, y0, 0), P(half_w, y0, 0), P(half_w * 0.6, L - mm(1.5), 0), P(0, L, 0), P(-half_w * 0.6, L - mm(1.5), 0)]
    lines = bs.sketchCurves.sketchLines
    segs = [lines.addByTwoPoints(pts[0], pts[1])]
    for p in pts[2:]:
        segs.append(lines.addByTwoPoints(segs[-1].endSketchPoint, p))
    lines.addByTwoPoints(segs[-1].endSketchPoint, segs[0].startSketchPoint)
    # fully constrained, or the solver drags the free corners when the length changes:
    # base corners fixed, tip on the Y axis at length_expr, shoulders 1.5 mm below the tip
    for p in (segs[0].startSketchPoint, segs[0].endSketchPoint):
        p.isFixed = True
    tip = segs[2].endSketchPoint
    sd = bs.sketchDimensions
    bs.geometricConstraints.addVerticalPoints(bs.originPoint, tip)
    sd.addDistanceDimension(bs.originPoint, tip, DO.VerticalDimensionOrientation, P(mm(3), L / 2, 0)).parameter.expression = length_expr
    for shoulder, sx in ((segs[1].endSketchPoint, 1), (segs[3].endSketchPoint, -1)):
        sd.addDistanceDimension(bs.originPoint, shoulder, DO.HorizontalDimensionOrientation, P(sx * mm(2), L - mm(3), 0)).parameter.expression = f"{round(half_w * 6, 3)} mm"
        sd.addDistanceDimension(shoulder, tip, DO.VerticalDimensionOrientation, P(sx * mm(2), L, 0)).parameter.expression = "1.5 mm"
    assert bs.isFullyConstrained, name
    profs = adsk.core.ObjectCollection.create()
    for p in bs.profiles:
        profs.add(p)
    ji = comp.features.extrudeFeatures.createInput(profs, FO.JoinFeatureOperation)
    ji.setDistanceExtent(False, VS("hand_t"))
    ji.participantBodies = [body]
    comp.features.extrudeFeatures.add(ji).name = name + " blade"
    return body

# arbor: 0.8 mm pin standing on the dial, ending 0.1 mm under the second hand
arbor = component("Arbor")
sk = arbor.sketches.add(plane(arbor, "dial_z", "Arbor base"))
sk.name = "Arbor circle"
circle(sk, mm(0.4), "0.8 mm")
ext = arbor.features.extrudeFeatures.addSimple(sk.profiles.item(0), VS("0.3 mm + 3 * hand_gap + 2 * hand_t - 0.1 mm"), FO.NewBodyFeatureOperation)
ext.name = "Arbor"
ext.bodies.item(0).name = "Arbor"

out = {}
for args in (("Hour hand", mm(1.3), True, mm(0.7), "hour_l", 0),
             ("Minute hand", mm(1.1), True, mm(0.5), "min_l", 0),
             ("Second hand", mm(0.8), False, mm(0.25), "sec_l", mm(4))):
    b = hand(*args)
    bb = b.boundingBox
    out[args[0]] = {"volume_mm3": round(b.volume * 1000, 3), "bodies": b.parentComponent.bRepBodies.count,
                    "z_mm": [round(bb.minPoint.z * 10, 2), round(bb.maxPoint.z * 10, 2)], "tip_y_mm": round(bb.maxPoint.y * 10, 2)}
ab = arbor.bRepBodies.item(0).boundingBox
out["Arbor"] = {"z_mm": [round(ab.minPoint.z * 10, 2), round(ab.maxPoint.z * 10, 2)]}
result = out
