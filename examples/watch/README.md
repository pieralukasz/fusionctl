# Analog wristwatch, one step per script

An agent-style assembly session: 11 components, native features (fillet, chamfer, mirror,
Hole, circular pattern), rigid and revolute joints, then the hands driven through their
joints. Each step was checked with `fusionctl bodies`, `timeline` and `interference` before
the next. Z-up document, dial facing +Z, 12 o'clock on +Y, crown at 3 o'clock (+X).

```sh
fusionctl new
fusionctl run examples/watch/01-params.py --atomic       # 22 user parameters (case_d 40, case_h 10, lug_w 20 ...)
fusionctl run examples/watch/02-case.py --atomic         # Case: cylinder, dial recess, bottom fillet, top chamfer
fusionctl run examples/watch/03-lugs.py --atomic         # one lug + filleted end, mirrored to all four
fusionctl run examples/watch/04-bar-holes.py --atomic    # one Hole feature, 2 points, through all four lugs
fusionctl run examples/watch/05-crown.py --atomic        # Crown: stem, chamfer, 18-groove knurl; stem Hole in the case
fusionctl run examples/watch/06-caseback.py --atomic     # Caseback under the case
fusionctl run examples/watch/07-dial.py --atomic         # Dial disc on the recess floor
fusionctl run examples/watch/08-markers.py --atomic      # one marker + circular pattern x12
fusionctl run examples/watch/09-hands.py --atomic        # Arbor + hour, minute, second hands (stacked in Z)
fusionctl run examples/watch/10-glass-bezel.py --atomic  # Glass (25 % opacity) + Bezel ring
fusionctl run examples/watch/11-straps.py --atomic       # strap stubs + spring bars, mirrored to 6 o'clock
fusionctl run examples/watch/12-finish.py --atomic       # appearances from the Fusion Appearance Library
fusionctl run examples/watch/13-joints.py --atomic       # Case grounded, 8 rigid joints, 3 revolute (Z) hand pivots
fusionctl run examples/watch/14-time.py --atomic         # 10:10:30 + tip angles + clearances
fusionctl interference                                   # No interference between 14 solid bodies
fusionctl run examples/watch/15-turn.py --atomic         # one hour in 24 frames (writes /tmp/demo/turn/*.png)
fusionctl params --set case_d=36mm                       # the whole watch follows; re-run 14-time afterwards
```

Verified numbers (Fusion 2705.1.30, case_d = 40 mm):

- Assembly 43.6 x 78.4 x 12.7 mm (X -20..23.6, Y -39.2..39.2, Z -1.5..11.2), 14 bodies in 11 components.
- Case 9461.05 mm³. Checked by hand: cylinder π·20²·10 = 12566.37 minus recess π·17²·4 = 3631.68,
  bottom fillet ≈ 26.7 and top chamfer 0.6²/2·2π·19.8 = 22.4 gives 8885.63 (the `02-case` value);
  each lug adds 172.8 − 22.3 (inside the case) − 2.6 (fillets) = 147.9; the bar holes remove
  4·π·0.6²·2.4 = 10.857 (reported exactly); the stem hole removes 5.42.
- Markers: 12 · 1.2 · 2.4 · 0.3 = 10.368 mm³ added (reported exactly). Strap stub 888.66 mm³
  = 19.4·16·3 − 2 fillets (20.6) − bar hole π·0.6²·19.4 (21.94).
- Hand layers at Z 7.0 / 7.5 / 8.0, 0.3 mm thick. Measured clearances: dial to hour hand 0.5,
  hour to minute 0.2, minute to second 0.2, second hand to glass 0.9, arbor to each hub 0.1 mm.
- 10:10:30 → hour 305.3°, minute 63°, second 180° clockwise from 12, read back from the joints and
  from the transformed hand tips.

Pitfalls met on the way:

- A revolute joint's `rotationValue` snaps to the angular display precision (0.1° by default):
  305.25° reads back as 305.3°.
- Any recompute (e.g. `params --set`) puts driven joints back to 0: re-run `14-time.py`.
- A hand outline with only its tip dimensioned let the solver drag the free corners on a parameter
  change, so the hour hub slid into the arbor (interference 0.14 mm³). Fix the base corners and
  dimension every other point; `09-hands.py` asserts `isFullyConstrained`.
- A sketch and a feature given the same name make Fusion rename the feature to "name (1)"; give
  sketches their own names ("Lug outline") before looking features up.
