# pyright: reportUndefinedVariable=false
# Step 2: hex head on the bed (XY plane), driven by head_af and head_h.
sk = root.sketches.add(root.xYConstructionPlane)
sk.name = "Hex"
hexagon = sk.sketchCurves.sketchLines.addScribedPolygon(P(0, 0, 0), 6, 0, mm(6.5), False)
sk.sketchDimensions.addOffsetDimension(hexagon.item(0), hexagon.item(3), P(mm(10), mm(10), 0)).parameter.expression = "head_af"
ext = root.features.extrudeFeatures.addSimple(sk.profiles.item(0), VS("head_h"), adsk.fusion.FeatureOperations.NewBodyFeatureOperation)
ext.name = "Head"
ext.bodies.item(0).name = "Bolt"
