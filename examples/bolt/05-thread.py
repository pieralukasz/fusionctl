# pyright: reportUndefinedVariable=false
# Step 5: a modelled (physical) M8x1.25 thread on the shank, so it prints.
body = root.bRepBodies.itemByName("Bolt")
shank = [f for f in body.faces if f.geometry.objectType.endswith("Cylinder")
         and abs(f.geometry.radius - design.userParameters.itemByName("d").value / 2) < 1e-6]
threads = root.features.threadFeatures
q = threads.threadDataQuery
ok, designation, cls = q.recommendThreadData(design.userParameters.itemByName("d").value, False, "ISO Metric profile")
info = threads.createThreadInfo(False, "ISO Metric profile", designation, cls)
t_in = threads.createInput(shank[0], info)
t_in.isModeled = True
t_in.isFullLength = True
threads.add(t_in).name = "M8 thread"
result = {"faces": len(shank), "designation": designation, "class": cls}
