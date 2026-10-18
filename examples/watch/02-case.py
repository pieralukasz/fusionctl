# pyright: reportUndefinedVariable=false
# Step 2: the case, its own component. A case_d x case_h cylinder on the bed with a
# recess for the dial cut down from the top, softened with a bottom fillet and a top chamfer.
FO = adsk.fusion.FeatureOperations
occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create())
case = occ.component
case.name = "Case"

sk = case.sketches.add(case.xYConstructionPlane)
sk.name = "Case outline"
c = sk.sketchCurves.sketchCircles.addByCenterRadius(P(0, 0, 0), mm(20))
sk.geometricConstraints.addCoincident(c.centerSketchPoint, sk.originPoint)
sk.sketchDimensions.addDiameterDimension(c, P(mm(25), mm(25), 0)).parameter.expression = "case_d"
ext = case.features.extrudeFeatures.addSimple(sk.profiles.item(0), VS("case_h"), FO.NewBodyFeatureOperation)
ext.name = "Case body"
body = ext.bodies.item(0)
body.name = "Case"

pl = case.constructionPlanes.createInput()
pl.setByOffset(case.xYConstructionPlane, VS("case_h"))
top = case.constructionPlanes.add(pl)
top.name = "Case top"
sk = case.sketches.add(top)
sk.name = "Dial recess"
c = sk.sketchCurves.sketchCircles.addByCenterRadius(P(0, 0, 0), mm(17))
sk.geometricConstraints.addCoincident(c.centerSketchPoint, sk.originPoint)
sk.sketchDimensions.addDiameterDimension(c, P(mm(20), mm(20), 0)).parameter.expression = "dial_d + 1 mm"
cut = case.features.extrudeFeatures.createInput(sk.profiles.item(0), FO.CutFeatureOperation)
cut.setDistanceExtent(False, VS("-pocket_d"))
cut.participantBodies = [body]
case.features.extrudeFeatures.add(cut).name = "Recess cut"

# outer circular edges, found by geometry: bottom (Z = 0) and top (Z = case_h), radius case_d / 2
r_out = design.userParameters.itemByName("case_d").value / 2
h = design.userParameters.itemByName("case_h").value
def outer_edge(z):
    for e in body.edges:
        g = e.geometry
        if isinstance(g, adsk.core.Circle3D) and abs(g.radius - r_out) < 1e-6 and abs(g.center.z - z) < 1e-6:
            return e
fi = case.features.filletFeatures.createInput()
fi.isRollingBall = True
edges = adsk.core.ObjectCollection.create(); edges.add(outer_edge(0))
fi.addConstantRadiusEdgeSet(edges, VS("1 mm"), False)
case.features.filletFeatures.add(fi).name = "Bottom fillet"
ch = case.features.chamferFeatures.createInput2()
edges = adsk.core.ObjectCollection.create(); edges.add(outer_edge(h))
ch.chamferEdgeSets.addEqualDistanceChamferEdgeSet(edges, VS("0.6 mm"), False)
case.features.chamferFeatures.add(ch).name = "Top chamfer"
result = {"component": case.name, "bodies": case.bRepBodies.count, "volume_mm3": round(body.volume * 1000, 2)}
