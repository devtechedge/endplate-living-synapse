export interface Plate {
  id: string;
  file: string;
  eyebrow: string;
  title: string;
  caption: string;
  alt: string;
}

export const PLATES: Plate[] = [
  {
    id: "hero",
    file: "hero.webp",
    eyebrow: "Plate 01 · Overview",
    title: "The junction at release",
    caption:
      "A motor axon enters from the upper left and branches into synaptic boutons above the folded motor endplate of a striated muscle fibre. At peak release, acetylcholine crosses the cleft while AChE waits in the basal lamina.",
    alt: "Macro render of a neuromuscular junction: a myelinated axon with three boutons, one cut away to reveal amber vesicles, above a pleated endplate and striated muscle fibre.",
  },
  {
    id: "axon",
    file: "axon.webp",
    eyebrow: "Plate 02 · Axon",
    title: "Saltatory conduction",
    caption:
      "Myelinated internodes insulate the motor axon; between them, nodes of Ranvier regenerate the action potential so the impulse reaches the terminal arborisation quickly.",
    alt: "Close macro view of an axon wrapped in ivory myelin internodes separated by nodes of Ranvier.",
  },
  {
    id: "bouton",
    file: "bouton.webp",
    eyebrow: "Plate 03 · Bouton",
    title: "The cutaway terminal",
    caption:
      "A quarter cutaway reveals amber synaptic vesicles, cristae-bearing mitochondria and active-zone ribbons. Twelve hero vesicles dock, fuse and recycle during the twelve-second loop.",
    alt: "Cutaway view into a synaptic bouton filled with amber vesicles and orange mitochondria.",
  },
  {
    id: "cleft",
    file: "cleft.webp",
    eyebrow: "Plate 04 · Cleft",
    title: "The twenty-nanometre gap",
    caption:
      "ACh clusters diffuse from active zones toward pentameric nicotinic receptors on the crests of the junctional folds. Jade acetylcholinesterase tethers terminate the signal.",
    alt: "Close view of the synaptic cleft with amber acetylcholine clusters above receptor-studded junctional folds.",
  },
  {
    id: "folds",
    file: "folds.webp",
    eyebrow: "Plate 05 · Endplate",
    title: "The folded crests",
    caption:
      "Pleated junctional folds multiply the postsynaptic membrane area and position nicotinic receptors at the crests, opposite the presynaptic release sites.",
    alt: "Pleated red junctional folds with pale receptor rosettes along each crest and green AChE clusters between them.",
  },
  {
    id: "sarcomere",
    file: "sarcomere.webp",
    eyebrow: "Plate 06 · Sarcomere",
    title: "Sliding filaments",
    caption:
      "Striated muscle fibre with Z-discs, T-tubules and sarcoplasmic reticulum. During contraction Z-discs move inward while the A-band stays constant — the I-band and H-zone narrow.",
    alt: "Close view of a striated red muscle fibre with pale Z-disc rings, T-tubules and green sarcoplasmic reticulum.",
  },
];

export interface ScienceFact {
  n: number;
  title: string;
  body: string;
}

export const SCIENCE_FACTS: ScienceFact[] = [
  {
    n: 1,
    title: "Myelin speeds the command",
    body: "Schwann cells wrap motor axons in myelin. Voltage-gated Na⁺ channels cluster at the nodes of Ranvier, regenerating the action potential so it reaches the terminal rapidly.",
  },
  {
    n: 2,
    title: "Depolarisation opens calcium gates",
    body: "When the action potential reaches the presynaptic bouton, P/Q-type (Cav2.1) voltage-gated Ca²⁺ channels open and Ca²⁺ enters down its steep electrochemical gradient.",
  },
  {
    n: 3,
    title: "Calcium triggers fusion",
    body: "Ca²⁺ binds synaptotagmin, which works with the SNARE complex (synaptobrevin, syntaxin-1 and SNAP-25) to drive docked vesicles through fusion at active-zone ribbons.",
  },
  {
    n: 4,
    title: "Acetylcholine is released",
    body: "Synaptic vesicles are loaded with acetylcholine by VAChT. Fusion releases ACh into the synaptic cleft, which is only about 20 nm wide in life.",
  },
  {
    n: 5,
    title: "AChE ends the signal",
    body: "Acetylcholinesterase is anchored in the basal lamina by collagen Q. It hydrolyses ACh into acetate and choline; choline is taken back into the terminal by CHT1.",
  },
  {
    n: 6,
    title: "Receptors are pentameric gates",
    body: "Adult muscle nicotinic ACh receptors are pentamers (α₂βδε) with two ACh-binding sites. Binding opens a cation channel, allowing Na⁺ influx and K⁺ efflux.",
  },
  {
    n: 7,
    title: "The endplate potential fires the fibre",
    body: "The resulting endplate potential depolarises the sarcolemma and opens voltage-gated Na⁺ channels, launching a muscle action potential.",
  },
  {
    n: 8,
    title: "T-tubules carry the signal inward",
    body: "The muscle action potential travels into T-tubules. There, the voltage sensor DHPR (Cav1.1) activates RyR1 channels in the sarcoplasmic reticulum, releasing stored Ca²⁺.",
  },
  {
    n: 9,
    title: "Calcium exposes actin",
    body: "Ca²⁺ binds troponin C, shifting tropomyosin away from myosin-binding sites on actin. Myosin heads cycle, pulling thin filaments toward the M-line.",
  },
  {
    n: 10,
    title: "The sarcomere shortens",
    body: "Z-discs move inward, narrowing the I-band and H-zone while the thick-filament A-band stays constant. This is the sliding-filament mechanism.",
  },
  {
    n: 11,
    title: "Relaxation is active",
    body: "SERCA pumps Ca²⁺ back into the sarcoplasmic reticulum. Without Ca²⁺, troponin–tropomyosin blocks the binding sites again and the fibre relaxes.",
  },
  {
    n: 12,
    title: "Rate codes for tension",
    body: "Repetitive stimulation lets Ca²⁺ and tension sum. Low rates give discrete twitches; high rates fuse into tetanus. Use the Stimulus rate control to explore this.",
  },
  {
    n: 13,
    title: "Myasthenia gravis (simplified)",
    body: "Autoantibodies most often target nicotinic ACh receptors, reducing available receptors and flattening junctional folds. The endplate potential falls, so contraction weakens and fatigues.",
  },
  {
    n: 14,
    title: "What this model exaggerates",
    body: "The cleft, vesicles, receptor rosettes and T-tubules are enlarged or simplified so they read at a glance. Colours are encoding, not literal tissue colour. This is an educational model, not a clinical tool.",
  },
];

export const REFERENCES = [
  "NCBI Bookshelf / StatPearls: Physiology, Neuromuscular Junction; Myasthenia Gravis.",
  "Alberts et al., Molecular Biology of the Cell, 7th ed. — cellular signalling and the cytoskeleton.",
  "Purves et al., Neuroscience, 6th ed. — synaptic transmission and the neuromuscular junction.",
  "Kandel et al., Principles of Neural Science, 6th ed. — motor units and synaptic physiology.",
  "Hall & Hall, Guyton and Hall Textbook of Medical Physiology, 14th ed. — excitation–contraction coupling.",
  "Slater, C. R. (2017). The structure of human neuromuscular junctions: some unanswered molecular questions. Int. J. Mol. Sci. 18, 2183.",
  "Fagerlund & Eriksson (2009). Current concepts in neuromuscular transmission. Br. J. Anaesth. 103, 108–114.",
  "Nicholls et al., From Neuron to Brain, 6th ed. — ion channels, synaptic transmission and plasticity.",
  "Li, Xiong & Mei (2018). Neuromuscular junction formation, aging, and disorders. Annu. Rev. Physiol. 80, 159–188.",
];

export const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: "Space", label: "Fire / trigger the signal" },
  { keys: "P", label: "Play or pause the loop" },
  { keys: "R", label: "Restart from rest" },
  { keys: "← / →", label: "Previous or next stage" },
  { keys: "1 – 5", label: "Camera: Overview, Axon, Bouton, Cleft, Sarcomere" },
  { keys: "0", label: "Reset view to Overview" },
  { keys: "C", label: "Cutaway / intact membrane" },
  { keys: "L", label: "Show or hide labels" },
  { keys: "Esc", label: "Close the Atlas or leave the tour" },
];

export const DISCLAIMER =
  "ENDPLATE is a simplified mechanistic teaching model, not medical advice, a diagnostic device or a validated clinical simulation. Geometry, time and colour are deliberately exaggerated for legibility.";

export const STIMULUS_COPY: Record<string, string> = {
  "Single twitch": "Each stimulus is followed by full relaxation.",
  "Wave summation": "Calcium and tension begin to sum between stimuli.",
  "Fused tetanus": "Tetanic contraction: individual twitches fuse into a sustained plateau.",
};
