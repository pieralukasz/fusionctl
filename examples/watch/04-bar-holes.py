# pyright: reportUndefinedVariable=false
# Step 4: spring-bar holes. One native Hole feature, two sketch points on a plane at the
# outer face of the 3 o'clock lugs, drilled through all four lugs along -X.
DO = adsk.fusion.DimensionOrientations
case = design.allComponents.itemByName("Case")
body = case.bRepBodies.itemByName("Case")
v0 = body.volume

pl = case.constructionPlanes.createInput()
pl.setByOffset(case.yZConstructionPlane, VS("lug_w / 2 + lug_t"))
side = case.constructionPlanes.add(pl)
side.name = "Lug outer face"
sk = case.sketches.add(side)
sk.name = "Bar centres"
# YZ-based sketch: sketch X = world -Z, sketch Y = world +Y
a = sk.sketchPoints.add(P(-mm(5), mm(25), 0))
b = sk.sketchPoints.add(P(-mm(5), -mm(25), 0))
sd = sk.sketchDimensions
sd.addDistanceDimension(sk.originPoint, a, DO.HorizontalDimensionOrientation, P(-mm(2), mm(28), 0)).parameter.expression = "lug_z + lug_h / 2"
sd.addDistanceDimension(sk.originPoint, a, DO.VerticalDimensionOrientation, P(mm(3), mm(12), 0)).parameter.expression = "case_d / 2 + lug_l - 2 mm"
sd.addDistanceDimension(sk.originPoint, b, DO.VerticalDimensionOrientation, P(mm(3), -mm(12), 0)).parameter.expression = "case_d / 2 + lug_l - 2 mm"
sk.geometricConstraints.addVerticalPoints(a, b)

pts = adsk.core.ObjectCollection.create(); pts.add(a); pts.add(b)
holes = case.features.holeFeatures
hi = holes.createSimpleInput(VS("bar_d"))
hi.setPositionBySketchPoints(pts)
hi.setAllExtent(adsk.fusion.ExtentDirections.PositiveExtentDirection)
hi.participantBodies = [body]
holes.add(hi).name = "Spring-bar holes"
removed = (v0 - body.volume) * 1000
result = {"removed_mm3": round(removed, 3), "expected_mm3": round(4 * 3.14159265 * 0.6 ** 2 * 2.4, 3),
          "a_world_mm": [round(c * 10, 2) for c in a.worldGeometry.asArray()],
          "b_world_mm": [round(c * 10, 2) for c in b.worldGeometry.asArray()], "faces": body.faces.count}
