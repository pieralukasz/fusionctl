# pyright: reportUndefinedVariable=false
# Step 3: the shank, a d-diameter cylinder standing on top of the head.
plane_in = root.constructionPlanes.createInput()
plane_in.setByOffset(root.xYConstructionPlane, VS("head_h"))
top = root.constructionPlanes.add(plane_in)
top.name = "Under head"
sk = root.sketches.add(top)
sk.name = "Shank circle"
c = sk.sketchCurves.sketchCircles.addByCenterRadius(P(0, 0, 0), mm(4))
sk.sketchDimensions.addDiameterDimension(c, P(mm(6), mm(6), 0)).parameter.expression = "d"
ext = root.features.extrudeFeatures.addSimple(sk.profiles.item(0), VS("length"), adsk.fusion.FeatureOperations.JoinFeatureOperation)
ext.name = "Shank"
