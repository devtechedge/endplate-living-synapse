# Science notes - what ENDPLATE shows, and what it simplifies

ENDPLATE is a **simplified mechanistic teaching model** of a human neuromuscular junction (NMJ): one lower
motor neuron driving one skeletal muscle fibre. It is not medical advice, a diagnostic device or a validated
clinical simulation. Geometry, timing and colour are deliberately exaggerated so that a single signalling
episode can be read at a glance.

This document is the source of truth for the numbers and claims used in the Atlas, the UI captions and the
README. Every numbered fact below is mapped to the Blender / GLB objects and the UI element that expresses
it.

## The six-stage loop (12 s at 24 fps = 288 frames)

| # | Stage | UI time | What the specimen does | Blender / GLB objects | Web expression |
| --- | --- | --- | --- | --- | --- |
| 1 | Rest | 0.0–1.0 s | Vesicles wait in the bouton; receptors idle on fold crests | `Vesicles_Static`, `Vesicle_Hero_01…12`, `Endplate_Folds` | Baseline traces, resting camera |
| 2 | Depolarisation | 1.0–3.0 s | A pulse travels down the myelinated axon to the terminal | `Axon_Trunk`, `Myelin_00…08`, `Pulse_Axon` | `scene/DynamicPhenomena.tsx` axon pulse shader; camera **Axon** |
| 3 | Ca²⁺ influx | 3.0–4.5 s | Presynaptic Ca²⁺ enters and primes docked vesicles | `Bouton_Cutaway`, `Bouton_Shell`, `Vesicle_Hero_*` | Amber practical light rises; camera **Bouton** |
| 4 | Vesicle fusion | 4.5–6.0 s | Docked vesicles fuse; ACh clusters spill into the cleft | `Active_Zones`, `Vesicle_Hero_*`, `ACh_Hero_*` | Hero vesicles shrink/fade at the active zone |
| 5 | ACh binding | 6.0–7.0 s | ACh diffuses across the cleft and opens nACh receptors; T-tubules fire | `Receptors` / `Receptors_Hot` (web), `AChE`, `T_Tubules`, `Sarcoplasmic_Reticulum` | Receptor glow keyed to ACh proximity; camera **Cleft** |
| 6 | Contraction & clearance | 7.0–12.0 s | Sarcomeres shorten, then AChE clears ACh and the fibre relaxes | `ZDiscs`, `ZDisc_Group`, `Muscle_Fibre`, `Endplate_Group` | Tension trace, Z-disc compression, camera **Sarcomere** |

## Numbered facts

1. **Myelin speeds the command.** Schwann cells wrap motor axons in myelin; voltage-gated Na⁺ channels
   cluster at the nodes of Ranvier and regenerate the action potential, so the impulse reaches the terminal
   quickly (saltatory conduction). *Scene:* `Axon_Trunk` wrapped by nine ivory internodes `Myelin_00…08`
   with nodal gaps. *UI:* camera **Axon**, label "Myelin sheath / Nodes of Ranvier", stage 2.
2. **Depolarisation opens calcium gates.** When the action potential reaches the presynaptic bouton, P/Q-type
   (Cav2.1) voltage-gated Ca²⁺ channels open and Ca²⁺ enters down its electrochemical gradient. *Scene:*
   pulse reaches the central bouton; amber practical lights inside `Bouton_Cutaway` brighten in frames 72–96.
   *UI:* stage 3, cytosolic Ca²⁺ trace.
3. **Calcium triggers fusion.** Ca²⁺ binds synaptotagmin, which works with the SNARE complex
   (synaptobrevin, syntaxin-1, SNAP-25) to drive docked vesicles through fusion at active-zone ribbons.
   *Scene:* `Active_Zones` ribbons at the cutaway floor; 12 `Vesicle_Hero_*` vesicles move from the reserve
   pool to dock, prime, fuse and recycle. *UI:* stage 4, "Vesicle Fusion".
4. **Acetylcholine is released.** Synaptic vesicles are loaded with ACh by VAChT; fusion releases ACh into
   the synaptic cleft, which is about **20 nm** wide in life. *Scene:* `Vesicles_Static` (142) and the hero
   vesicles; 18 animated `ACh_Hero_*` clusters (three molecules each) appear in the cleft from frame 108.
   *UI:* stage 4–5, cleft label.
5. **AChE ends the signal.** Acetylcholinesterase is anchored in the basal lamina by collagen Q; it
   hydrolyses ACh into acetate and choline, and choline is reclaimed by CHT1. *Scene:* jade `AChE` tethers
   on the folds; ACh clusters shrink and vanish between frames 214 and 242. *UI:* stage 6 caption.
6. **Receptors are pentameric gates.** Adult muscle nicotinic ACh receptors are pentamers (α₂βδε) with two
   ACh-binding sites; binding opens a cation channel, allowing Na⁺ influx and K⁺ efflux. *Scene:* 300
   receptor rosettes (five subunit beads around a central pore) on the fold crests; 12 are "hot" receptors
   that glow during binding. *UI:* `src/scene/Receptors.tsx` emissive response, label "nACh receptor".
7. **The endplate potential fires the fibre.** The endplate potential depolarises the sarcolemma and opens
   voltage-gated Na⁺ channels, launching a muscle action potential. *Scene / UI:* `endplatePotentialAt()` in
   `src/state/timeline.ts` produces the sharp EPP peak near 6.08 s in the membrane-potential trace.
8. **T-tubules carry the signal inward.** The muscle action potential travels into T-tubules, where the
   voltage sensor DHPR (Cav1.1) activates RyR1 channels in the sarcoplasmic reticulum, releasing stored Ca²⁺.
   *Scene:* `T_Tubules` rings around `Muscle_Fibre`, `Sarcoplasmic_Reticulum` lace, `Pulse_T` glow moving
   from a T-tubule into the SR (frames 144–196). *UI:* stage 5–6, cytosolic Ca²⁺ trace.
9. **Calcium exposes actin.** Ca²⁺ binds troponin C, shifting tropomyosin away from myosin-binding sites on
   actin; myosin heads cycle and pull thin filaments toward the M-line. *Scene:* striated `Muscle_Fibre`
   material (A-band, I-band, Z-line) with `ZDiscs`. *UI:* stage 6 caption.
10. **The sarcomere shortens.** Z-discs move inward, narrowing the I-band and H-zone while the thick-filament
    A-band stays constant - the sliding-filament mechanism. *Scene:* `ZDisc_Group` compresses ~10 % along X
    at frames 164–226 and returns to 100 % by frame 288; `Endplate_Group` compresses ~6 %. *UI:* Tension
    trace, "Contraction & Clearance".
11. **Relaxation is active.** SERCA pumps Ca²⁺ back into the sarcoplasmic reticulum; without Ca²⁺,
    troponin–tropomyosin blocks the binding sites again and the fibre relaxes. *Scene:* Z-discs and endplate
    return to rest; cytosolic Ca²⁺ falls. *UI:* tension trace returns to baseline by 12 s.
12. **Rate codes for tension.** Repetitive stimulation lets Ca²⁺ and tension sum: low rates give discrete
    twitches, high rates fuse into tetanus. *UI:* **Stimulus rate** slider (1–40 Hz) drives a pulse train
    from 7.0 s to 8.8 s through a twitch kernel with Hill-type saturation; labels switch at 5 Hz
    ("Wave summation") and 16 Hz ("Fused tetanus").
13. **Myasthenia gravis (simplified).** Autoantibodies most often target nicotinic ACh receptors, reducing
    available receptors and flattening junctional folds; the endplate potential falls, so contraction
    weakens and fatigues. *UI:* **Condition → Myasthenia gravis** dims the receptor field (35 % availability
    instead of 100 %), scales tension to 55 %, lowers the endplate potential and updates the caption.
14. **What this model exaggerates.** The cleft, vesicles, receptor rosettes and T-tubules are enlarged or
    simplified so they read at a glance. Colours encode identity rather than literal tissue colour. This is
    an educational model, not a clinical tool. *UI:* Atlas disclaimer, README disclaimer.

## Deliberate simplifications

- **Scale.** The real cleft is ~20 nm, a synaptic vesicle ~40–50 nm and a receptor ~8 nm across; here the
  cleft is roughly 1/8 of the bouton diameter and vesicles are ~1/10, so the scene is not to scale. The
  bouton is shown ~30–50× larger relative to the muscle fibre than in vivo.
- **Counts.** A human motor terminal contains hundreds of thousands of vesicles and roughly 10⁵ receptors
  per endplate; the model shows 154 vesicles and 300 receptor rosettes.
- **Timing.** Real transmission takes milliseconds (vesicle fusion ~0.2 ms, EPP rise <1 ms, twitch ~50–100 ms);
  the film stretches the episode to 12 s and spaces stages evenly for legibility. The stimulus window
  (7.0–8.8 s) is a teaching device, not a measurement.
- **Molecules.** ACh is shown as glowing amber clusters of three low-poly icospheres, not as a space-filling
  CPK model; AChE is a jade tether, not a tetrameric structure; receptor rosettes are stylised pentamers.
- **Colour encoding.** Oxblood muscle, ivory myelin, amber ACh/vesicles, cyan electrical activity, jade
  AChE/SR and pale receptor rosettes are an illustrative palette, not tissue colour.
- **Myasthenia gravis.** A single toggle, not a disease model: no autoantibody classes, complement-mediated
  fold destruction, thymoma, fatigue kinetics or treatment response. Receptor availability (0.35) and peak
  tension (0.55) are chosen to be visibly different, not measured clinical values.
- **Tetanus and summation.** The twitch kernel (rise 0.10 s, decay 0.40 s) with Hill saturation
  `raw / (raw + 1.8)` is a phenomenological approximation that reproduces the qualitative switch from
  twitch to fused tetanus; it is not a cross-bridge kinetic model.
- **Calcium.** Presynaptic Ca²⁺ entry is shown as a single wave, not as nanodomains; presynaptic Ca²⁺ is
  intentionally unchanged in the myasthenia toggle because the disease is postsynaptic.
- **Force, fatigue and temperature.** No length–tension curve, ATP depletion, fatigue or temperature effects
  are modelled.

## References and further reading

1. NCBI Bookshelf / StatPearls: *Physiology, Neuromuscular Junction*; *Myasthenia Gravis*.
2. Alberts et al., *Molecular Biology of the Cell*, 7th ed. - cellular signalling and the cytoskeleton.
3. Purves et al., *Neuroscience*, 6th ed. - synaptic transmission and the neuromuscular junction.
4. Kandel et al., *Principles of Neural Science*, 6th ed. - motor units and synaptic physiology.
5. Hall & Hall, *Guyton and Hall Textbook of Medical Physiology*, 14th ed. - excitation–contraction coupling.
6. Slater, C. R. (2017). The structure of human neuromuscular junctions: some unanswered molecular
   questions. *Int. J. Mol. Sci.* 18, 2183.
7. Fagerlund, M. J. & Eriksson, L. I. (2009). Current concepts in neuromuscular transmission.
   *Br. J. Anaesth.* 103, 108–114.
8. Nicholls et al., *From Neuron to Brain*, 6th ed. - ion channels, synaptic transmission and plasticity.
9. Li, L., Xiong, W.-C. & Mei, L. (2018). Neuromuscular junction formation, aging, and disorders.
   *Annu. Rev. Physiol.* 80, 159–188.

## Disclaimer

ENDPLATE is an educational model. It is **not medical advice**, a diagnostic device or a validated clinical
simulation. Do not use it to make clinical, educational-assessment or treatment decisions.
