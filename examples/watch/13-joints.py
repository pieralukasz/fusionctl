# pyright: reportUndefinedVariable=false
# Step 13: assembly. Every part was built in place with its component origin at the dial
# centre, so the joints connect component origin points. The case is grounded; caseback,
# crown, dial, arbor, glass, bezel, straps and spring bars are rigid to it; the three hands
# get revolute joints about Z on the dial centre.
J = adsk.fusion.JointGeometry
occ = {o.component.name: o for o in root.occurrences}

def origin(name):
    o = occ[name]
    return J.createByPoint(o.component.originConstructionPoint.createForAssemblyContext(o))

occ["Case"].isGrounded = True
joints = {}
for part in ("Caseback", "Crown", "Dial", "Arbor", "Glass", "Bezel", "Straps", "Spring bars"):
    ji = root.joints.createInput(origin(part), origin("Case"))
    ji.setAsRigidJointMotion()
    j = root.joints.add(ji)
    j.name = part + " fixed"
for hand in ("Hour hand", "Minute hand", "Second hand"):
    ji = root.joints.createInput(origin(hand), origin("Dial"))
    ji.setAsRevoluteJointMotion(adsk.fusion.JointDirections.ZAxisJointDirection)
    j = root.joints.add(ji)
    j.name = hand.split()[0] + " pivot"
result = {j.name: j.jointMotion.objectType.split("::")[-1] for j in root.joints}
