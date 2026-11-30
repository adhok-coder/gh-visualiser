# User Evaluation Protocol — GH Visualiser Thesis Study

## 1. Study Goal & Research Questions

This protocol evaluates whether **GH Visualiser** reduces verification time and cognitive friction when AEC practitioners and students inspect unfamiliar Grasshopper definitions without launching Rhino.

- **RQ1 (Verification Speed):** Does GH Visualiser reduce the time required to identify and verify a `.gh` file compared to launching Rhino/Grasshopper?
- **RQ2 (Comprehension Accuracy):** Can participants accurately identify entry inputs, critical-path transformations, and terminal outputs without running the script?
- **RQ3 (Usability & Trust):** What is the perceived usability (SUS) and collaborative value of non-destructive comments, semantic grouping, and version diffing?

---

## 2. Study Design (Within-Subjects Crossover)

- **Participants:** `n = 8–12` AEC graduate students, computational designers, architects, or structural/environmental engineers familiar with Grasshopper.
- **Conditions:**
  - **Condition A (Baseline):** Standard Rhino 8 + Grasshopper desktop workflow.
  - **Condition B (Treatment):** **GH Visualiser** web application.
- **Counterbalancing:** Half of participants start with Condition A on Definition Set 1 and Condition B on Definition Set 2; the other half reverse the order to eliminate learning bias.
- **Suggested Test Definitions (Comparable Complexity):**
  - *Set 1:* Medium parametric geometry script (~30–60 components, e.g. `icosahedron-weave.gh` or `parametric-massing.gh`).
  - *Set 2:* Multi-stage analytical script with Clusters (~150+ components, e.g. `wind-cluster-sample.gh` or a Ladybug definition).

---

## 3. Standardized Tasks (Per Condition)

### Task 1 — Quick Verification ("Did I Receive the Right File?")
- **Prompt:** *"You are handed 3 `.gh` files with ambiguous names (`model_v1.gh`, `model_final.gh`, `model_alt.gh`). Identify which file implements the requested facade/wind workflow and list its primary input parameters."*
- **Measurements:**
  - Time from clicking/opening file to correct identification (seconds, including software launch/load time).
  - Binary accuracy (`Correct` / `Incorrect`).

### Task 2 — Logic Comprehension & Critical-Path Tracing
- **Prompt:** *"Without modifying the geometry, answer 4 standardized comprehension questions: (1) What are the key numeric inputs and current values? (2) Which component forms the main bottleneck/hub? (3) Are there any unused/disconnected nodes? (4) Summarize what a nested Cluster or main group does."*
- **Measurements:**
  - Task completion time (seconds).
  - Comprehension score (`0–4` rubric).

### Task 3 — Documentation & Handoff (GH Visualiser Only)
- **Prompt:** *"Use GH Visualiser to group 3–5 related components into a semantic understanding group (`Ctrl+G`), attach one review comment to a parameter, and export either a Share Link / `.ghvis.json` bundle or AI JSON."*
- **Measurements:**
  - Task completion success (`Pass` / `Assisted` / `Fail`).

---

## 4. Quantitative Instruments

### 4.1 System Usability Scale (SUS — 10 Items, 1 = Strongly Disagree to 5 = Strongly Agree)
1. I think that I would like to use GH Visualiser frequently for reviewing `.gh` files.
2. I found GH Visualiser unnecessarily complex.
3. I thought GH Visualiser was easy to use.
4. I think that I would need the support of a technical person to be able to use GH Visualiser.
5. I found the various functions (search, topology, diff, grouping) were well integrated.
6. I thought there was too much inconsistency in GH Visualiser.
7. I would imagine that most computational designers would learn to use GH Visualiser very quickly.
8. I found GH Visualiser very cumbersome to use.
9. I felt very confident using GH Visualiser.
10. I needed to learn a lot of things before I could get going with GH Visualiser.

### 4.2 Data Recording Template

| Participant ID | Role / Years GH Exp | Condition Order | T1 Time (Rhino) | T1 Time (GH Vis) | T1 Accuracy | T2 Score (Rhino /4) | T2 Score (GH Vis /4) | SUS Score (0–100) |
|---|---|---|---:|---:|---|---:|---:|---:|
| P01 | | A → B | | | | | | |
| P02 | | B → A | | | | | | |

---

## 5. Semi-Structured Debrief Interview (5 Minutes)
1. *Where did GH Visualiser save the most time compared to your usual Rhino workflow?*
2. *Did the Grasshopper-style capsules, Fancy Wires, and navigation match your mental model of Grasshopper?*
3. *How useful were Topological Analysis, Cluster drilldown, and Version Diff when reading someone else's script?*
4. *What information was still missing when inspecting a definition without executing geometry?*
