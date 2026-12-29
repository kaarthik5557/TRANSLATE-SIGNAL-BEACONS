(function () {
  "use strict";

  const SignalBeacons = (window.SignalBeacons = window.SignalBeacons || {});

  /**
   * Level definitions for G1745: Translate Signal Beacons.
   * Milestone 1 ships with Sector 01 to prove out the complete core loop.
   */
  SignalBeacons.Levels = [
    {
      id: 1,
      code: "SECTOR 01",
      name: "First Relay",
      timeLimit: 90,
      startingPulses: 10,
      maxStability: 3,
      requiredDeliveries: 3,
      targetSignal: "GAMMA",

      beacons: [
        {
          id: "src",
          label: "SRC",
          kind: "source",
          x: 105,
          y: 270,
          signalType: "ALPHA",
          hotkey: "Space"
        },
        {
          id: "rly",
          label: "RLY",
          kind: "relay",
          x: 275,
          y: 270,
          activeBranch: 0,
          hotkey: "1"
        },
        {
          id: "cnvA",
          label: "CNV-A",
          kind: "converter",
          x: 495,
          y: 155,
          ruleIndex: 0, // α→β
          hotkey: "2"
        },
        {
          id: "cnvB",
          label: "CNV-B",
          kind: "converter",
          x: 495,
          y: 385,
          ruleIndex: 2, // starts mistuned (γ→α); player tunes to α→β
          hotkey: "3"
        },
        {
          id: "cnvC",
          label: "CNV-C",
          kind: "converter",
          x: 685,
          y: 270,
          ruleIndex: 2, // starts mistuned (γ→α); player tunes to β→γ
          hotkey: "4"
        },
        {
          id: "tgt",
          label: "TGT",
          kind: "target",
          x: 860,
          y: 270,
          requiredType: "GAMMA",
          hotkey: null
        }
      ],

      paths: [
        { id: "p_src_rly", from: "src", to: "rly" },
        { id: "p_rly_cnvA", from: "rly", to: "cnvA" },
        { id: "p_rly_cnvB", from: "rly", to: "cnvB" },
        { id: "p_cnvA_cnvC", from: "cnvA", to: "cnvC" },
        { id: "p_cnvB_cnvC", from: "cnvB", to: "cnvC" },
        { id: "p_cnvC_tgt", from: "cnvC", to: "tgt" }
      ],

      // Upper path passes through static interference (slower + lower delivery bonus).
      interferenceZones: [
        {
          id: "iz_upper",
          label: "STATIC ZONE",
          x: 332,
          y: 162,
          width: 112,
          height: 98,
          speedFactor: 0.55,
          drainRate: 36
        }
      ],

      // Moving gate patrols across the final corridor between CNV-C and TGT.
      movingBlockers: [
        {
          id: "mb_gate",
          label: "GATE",
          x: 772,
          y: 270,
          width: 18,
          height: 54,
          minY: 185,
          maxY: 355,
          speed: 1.45,
          phase: 0
        }
      ]
    }
  ];
})();
