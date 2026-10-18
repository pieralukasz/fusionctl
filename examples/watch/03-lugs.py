# pyright: reportUndefinedVariable=false
# Step 3: four lugs. One lug is sketched and dimensioned from the parameters, joined to
# the case, its outer corners filleted, then mirrored to 9 o'clock and to 6 o'clock.
FO = adsk.fusion.FeatureOperations
DO = adsk.fusion.DimensionOrientations
case = design.allComponents.itemByName("Case")
body = case.bRepBodies.itemByName("Case")

pl = case.constructionPlanes.createInput()
pl.setByOffset(case.xYConstructionPlane, VS("lug_z"))
lug_plane = case.constructionPlanes.add(pl)
lug_plane.name = "Lug underside"
sk = case.sketches.add(lug_plane)
sk.name = "Lug outline"
# lug at 12 o'clock on the 3 o'clock side: X from lug_w/2 to lug_w/2 + lug_t, Y from 5 mm inside the case to lug_l outside
lines = sk.sketchCurves.sketchLines.addTwoPointRectangle(P(mm(10), mm(15), 0), P(mm(12.4), mm(27), 0))
gc, sd = sk.geometricConstraints, sk.sketchDimensions
for i, ln in enumerate(lines):
    (gc.addHorizontal if i % 2 == 0 else gc.addVertical)(ln)
corner = min((ln.startSketchPoint for ln in lines), key=lambda p: p.geometry.x + p.geometry.y)
sd.addDistanceDimension(sk.originPoint, corner, DO.HorizontalDimensionOrientation, P(mm(5), mm(14), 0)).parameter.expression = "lug_w / 2"
sd.addDistanceDimension(sk.originPoint, corner, DO.VerticalDimensionOrientation, P(mm(8), mm(8), 0)).parameter.expression = "case_d / 2 - 5 mm"
bottom = min(lines, key=lambda ln: ln.startSketchPoint.geometry.y + ln.endSketchPoint.geometry.y)
side = min(lines, key=lambda ln: ln.startSketchPoint.geometry.x + ln.endSketchPoint.geometry.x)
sd.addDistanceDimension(bottom.startSketchPoint, bottom.endSketchPoint, DO.HorizontalDimensionOrientation, P(mm(11), mm(15), 0)).parameter.expression = "lug_t"
sd.addDistanceDimension(side.startSketchPoint, side.endSketchPoint, DO.VerticalDimensionOrientation, P(mm(8), mm(22), 0)).parameter.expression = "lug_l + 5 mm"
assert sk.isFullyConstrained and sk.profiles.count == 1

ji = case.features.extrudeFeatures.createInput(sk.profiles.item(0), FO.JoinFeatureOperation)
ji.setDistanceExtent(False, VS("lug_h"))
ji.participantBodies = [body]
lug = case.features.extrudeFeatures.add(ji)
lug.name = "Lug"

# the two vertical edges at the outer end of the lug (largest Y)
y_end = max(e.boundingBox.maxPoint.y for e in body.edges)
ends = adsk.core.ObjectCollection.create()
for e in body.edges:
    g = e.geometry
    if isinstance(g, adsk.core.Line3D) and abs(g.startPoint.y - y_end) < 1e-6 and abs(g.endPoint.y - y_end) < 1e-6 \
            and abs(g.startPoint.x - g.endPoint.x) < 1e-6:
        ends.add(e)
assert ends.count == 2, ends.count
fi = case.features.filletFeatures.createInput()
fi.isRollingBall = True
fi.addConstantRadiusEdgeSet(ends, VS("lug_t / 2 - 0.2 mm"), False)
lug_fillet = case.features.filletFeatures.add(fi)
lug_fillet.name = "Lug end"

feats = adsk.core.ObjectCollection.create()
feats.add(lug); feats.add(lug_fillet)
m = case.features.mirrorFeatures
mirror9 = m.add(m.createInput(feats, case.yZConstructionPlane))
mirror9.name = "Lug mirror 9"
feats.add(mirror9)
m.add(m.createInput(feats, case.xZConstructionPlane)).name = "Lug mirror 6"
result = {"bodies": case.bRepBodies.count, "faces": body.faces.count, "volume_mm3": round(body.volume * 1000, 2)}
