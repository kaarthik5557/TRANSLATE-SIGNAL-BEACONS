export const LEVELS = [
  {
    id: 1,
    name: "SECTOR 01 // FIRST RELAY",
    timeLimit: 120,
    maxPulses: 12,
    maxEnergy: 12,
    maxStability: 3,
    targetDeliveries: 3,
    pulseSpeed: 210,
    beacons: [
      {
        id: "SRC",
        type: "source",
        label: "SRC",
        x: 130,
        y: 270,
        signalType: "alpha",
        next: ["CNV-A"],
      },
      {
        id: "CNV-A",
        type: "converter",
        label: "CNV-A",
        x: 370,
        y: 270,
        ruleIndex: 0, // α→β
        next: ["CNV-B"],
      },
      {
        id: "CNV-B",
        type: "converter",
        label: "CNV-B",
        x: 610,
        y: 270,
        ruleIndex: 2, // starts at γ→α; player tunes to β→γ
        next: ["TGT"],
      },
      {
        id: "TGT",
        type: "target",
        label: "TGT",
        x: 830,
        y: 270,
        accepts: "gamma",
        next: [],
      },
    ],
    interferenceZones: [],
    movingBlockers: [],
  },
];
