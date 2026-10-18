# pyright: reportUndefinedVariable=false
# Step 4: lead-in chamfer on the tip, so the nut starts straight.
body = root.bRepBodies.itemByName("Bolt")
edges = adsk.core.ObjectCollection.create()
top_z = max(e.boundingBox.maxPoint.z for e in body.edges)
for e in body.edges:
    if e.geometry.objectType.endswith("Circle3D") and abs(e.boundingBox.maxPoint.z - top_z) < 1e-6:
        edges.add(e)
ch = root.features.chamferFeatures.createInput2()
ch.chamferEdgeSets.addEqualDistanceChamferEdgeSet(edges, VS("tip"), True)
root.features.chamferFeatures.add(ch).name = "Tip chamfer"
result = {"tip_edges": edges.count}
