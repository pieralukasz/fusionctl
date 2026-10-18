# M8 hex bolt, one feature per script

An agent-style session: each script adds one feature, and the agent checks the result
(`fusionctl bodies`, `fusionctl timeline`) before the next step. Z-up document.

```sh
fusionctl new
fusionctl run examples/bolt/01-params.py --atomic   # user parameters
fusionctl run examples/bolt/02-head.py --atomic     # hex head, 13 mm across flats
fusionctl run examples/bolt/03-shank.py --atomic    # 8 mm shank, 20 mm long
fusionctl run examples/bolt/04-tip.py --atomic      # 0.8 mm lead-in chamfer
fusionctl run examples/bolt/05-thread.py --atomic   # modelled M8x1.25 6g thread
fusionctl bodies                                    # 1605.1 mm³, 13 x 15.01 x 25.5 mm
fusionctl params --set length=30mm                  # the thread follows
```

Checked by hand: head 804.97 mm³ = (√3/2)·13²·5.5, plus shank π·4²·20 = 1005.31 mm³.
