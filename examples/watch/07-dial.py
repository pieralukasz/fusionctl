# pyright: reportUndefinedVariable=false
# Step 7: the dial, its own component: a dial_d disc lying on the floor of the recess
# (top face at dial_z). The arbor and the hands stand on it later.
FO = adsk.fusion.FeatureOperations
occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create())
dial = occ.component
dial.name = "Dial"
pi = dial.constructionPlanes.createInput()
pi.setByOffset(dial.xYConstructionPlane, VS("case_h - pocket_d"))
floor_plane = dial.constructionPlanes.add(pi)
floor_plane.name = "Recess floor"
sk = dial.sketches.add(floor_plane)
sk.name = "Dial outline"
c = sk.sketchCurves.sketchCircles.addByCenterRadius(P(0, 0, 0), mm(16.5))
sk.geometricConstraints.addCoincident(c.centerSketchPoint, sk.originPoint)
sk.sketchDimensions.addDiameterDimension(c, P(mm(20), mm(20), 0)).parameter.expression = "dial_d"
ext = dial.features.extrudeFeatures.addSimple(sk.profiles.item(0), VS("dial_t"), FO.NewBodyFeatureOperation)
ext.name = "Dial disc"
body = ext.bodies.item(0)
body.name = "Dial"
result = {"volume_mm3": round(body.volume * 1000, 3), "expected_mm3": round(3.14159265 * 16.5 ** 2 * 0.5, 3),
          "top_z_mm": round(body.boundingBox.maxPoint.z * 10, 3)}
