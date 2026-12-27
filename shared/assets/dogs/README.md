# Dogs

The group's dogs are Nicolas (`dog-1`), Louis (`dog-2`), Lola (`dog-3`) and Thor (`dog-4`). Nova (`dog-5`) shows up only with the **Extended Roster** on.

- **Random picks** draw from `rosterDogs(mode)` in `shared/dogs.tsx`: the classic four, plus Nova in the Extended Roster.
  - TD Fight: a dog pops in when a combo reaches its third hit.
  - Kabum!: a dog cheers when you blow up a rival or grab a big coin.
  - Josistas: the referee dogs.
  - Boss Battles: the dog that parachutes in the `?` block.
- **Lineups** also use the mode's dogs: Metralhadores' ending and Boss Battles' game-complete screen.
- **Girls Pop!:** Lola cheers Bia on after every stage; in the Extended Roster, she and Nova take turns at random.
- **Set roles** stay with the classic four: in TD Kart they're the race officials (until `games/td-kart/assets/officials/officials.png` replaces them with drawings).

Drop one transparent PNG per dog here, named after its ID in `shared/dogs.tsx`: `dog-1.png` to `dog-5.png`.

Use a square image (512×512 works well) showing the dog from the chest up and facing **right**. Games mirror it when the dog enters from the right so it faces the center. Keep the dog touching the bottom edge.

Until a photo exists, games draw a cartoon placeholder in that dog's coat color. Rename the dogs and tune each bark pitch in `shared/dogs.tsx`.
