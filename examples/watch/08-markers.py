# pyright: reportUndefinedVariable=false
# Step 8: hour markers. One raised 1.2 x 2.4 mm bar at 12 o'clock, 0.3 mm high, joined to
# the dial, then a native circular pattern makes all 12 around the dial axis.
FO = adsk.fusion.FeatureOperations
DO = adsk.fusion.DimensionOrientations
dial = design.allComponents.itemByName("Dial")
body = dial.bRepBodies.itemByName("Dial")
v0 = body.volume
pi = dial.constructionPlanes.createInput()
pi.setByOffset(dial.xYConstructionPlane, VS("dial_z"))
top = dial.constructionPlanes.add(pi)
top.name = "Dial top"
sk = dial.sketches.add(top)
sk.name = "Marker outline"
lines = sk.sketchCurves.sketchLines.addTwoPointRectangle(P(-mm(0.6), mm(12.9), 0), P(mm(0.6), mm(15.3), 0))
gc, sd = sk.geometricConstraints, sk.sketchDimensions
for i, ln in enumerate(lines):
    (gc.addHorizontal if i % 2 == 0 else gc.addVertical)(ln)
right_top = max((ln.startSketchPoint for ln in lines), key=lambda p: p.geometry.x + p.geometry.y)
sd.addDistanceDimension(sk.originPoint, right_top, DO.HorizontalDimensionOrientation, P(mm(2), mm(17), 0)).parameter.expression = "0.6 mm"
sd.addDistanceDimension(sk.originPoint, right_top, DO.VerticalDimensionOrientation, P(mm(3), mm(10), 0)).parameter.expression = "dial_d / 2 - 1.2 mm"
bottom = min(lines, key=lambda ln: ln.startSketchPoint.geometry.y + ln.endSketchPoint.geometry.y)
side = max(lines, key=lambda ln: ln.startSketchPoint.geometry.x + ln.endSketchPoint.geometry.x)
sd.addDistanceDimension(bottom.startSketchPoint, bottom.endSketchPoint, DO.HorizontalDimensionOrientation, P(0, mm(12), 0)).parameter.expression = "1.2 mm"
sd.addDistanceDimension(side.startSketchPoint, side.endSketchPoint, DO.VerticalDimensionOrientation, P(mm(2), mm(14), 0)).parameter.expression = "2.4 mm"
assert sk.isFullyConstrained and sk.profiles.count == 1
ji = dial.features.extrudeFeatures.createInput(sk.profiles.item(0), FO.JoinFeatureOperation)
ji.setDistanceExtent(False, VS("0.3 mm"))
ji.participantBodies = [body]
marker = dial.features.extrudeFeatures.add(ji)
marker.name = "Marker 12"
ents = adsk.core.ObjectCollection.create(); ents.add(marker)
cp = dial.features.circularPatternFeatures.createInput(ents, dial.zConstructionAxis)
cp.quantity = V(12)
cp.totalAngle = VS("360 deg")
dial.features.circularPatternFeatures.add(cp).name = "Hour markers"
added = (body.volume - v0) * 1000
result = {"added_mm3": round(added, 4), "expected_mm3": round(12 * 1.2 * 2.4 * 0.3, 4), "dial_faces": body.faces.count,
          "bodies": dial.bRepBodies.count}
