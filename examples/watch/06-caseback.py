# pyright: reportUndefinedVariable=false
# Step 6: caseback, its own component: a disc under the case (Z from -cb_h to 0),
# 2 mm in from the case edge, with a chamfered bottom edge.
FO = adsk.fusion.FeatureOperations
occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create())
cb = occ.component
cb.name = "Caseback"
sk = cb.sketches.add(cb.xYConstructionPlane)
sk.name = "Caseback outline"
c = sk.sketchCurves.sketchCircles.addByCenterRadius(P(0, 0, 0), mm(18))
sk.geometricConstraints.addCoincident(c.centerSketchPoint, sk.originPoint)
sk.sketchDimensions.addDiameterDimension(c, P(mm(22), mm(22), 0)).parameter.expression = "case_d - 4 mm"
ei = cb.features.extrudeFeatures.createInput(sk.profiles.item(0), FO.NewBodyFeatureOperation)
ei.setDistanceExtent(False, VS("-cb_h"))
ext = cb.features.extrudeFeatures.add(ei)
ext.name = "Caseback"
body = ext.bodies.item(0)
body.name = "Caseback"
z_min = body.boundingBox.minPoint.z
edges = adsk.core.ObjectCollection.create()
for e in body.edges:
    if isinstance(e.geometry, adsk.core.Circle3D) and abs(e.geometry.center.z - z_min) < 1e-6:
        edges.add(e)
ch = cb.features.chamferFeatures.createInput2()
ch.chamferEdgeSets.addEqualDistanceChamferEdgeSet(edges, VS("0.5 mm"), False)
cb.features.chamferFeatures.add(ch).name = "Caseback chamfer"
result = {"volume_mm3": round(body.volume * 1000, 2), "z_mm": [round(z_min * 10, 2), round(body.boundingBox.maxPoint.z * 10, 2)]}
