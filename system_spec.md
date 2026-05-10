# System Specification: CrossFit Thao Dien Belt Ranking System

## 1. Core Domain Logic

The application tracks user performance across 7 primary benchmark workouts and 2 optional milestone workouts. Each workout performance corresponds to a "Belt Level." Earning a belt level in a workout awards a specific number of points. The user's total points determine their overall Belt Status.

### 1.1 Point Allocation per Workout

- **Black Belt Level:** 5 points
- **Red Belt Level:** 4 points
- **Blue Belt Level:** 3 points
- **Yellow Belt Level:** 2 points
- **White Belt Level:** 1 point

### 1.2 Overall Belt Tier Thresholds (Total Points)

- **White Belt:** 1 - 10 points
- **Yellow Belt:** 11 - 17 points
- **Blue Belt:** 18 - 26 points
- **Red Belt:** 27 - 31 points
- **Black Belt:** 32 - 35 points

### 1.3 Business Rules

- **Data Reset:** Points and scores reset before each new testing season. Historical high scores do not carry over unless retested.
- **Optional Milestones:** "Amanda" and "Murph" are bonus workouts. They are not required to generate a baseline score, but completing them adds to the total point pool, potentially bumping the user to a higher overall belt.
- **Murph Attendance:** Attending the "Murph" workout grants 1 base point, regardless of score.

------

## 2. Benchmark Workouts (Data Models)

### WOD 1: Turkish Get Up

- **Metric:** Weight lifted (Both arms paused unless specified).
- **Black:** 50% Bodyweight (BW), one arm.
- **Red:** Women (W): 20-24kg | Men (M): 28-32kg.
- **Blue:** W: 15-19kg | M: 22.5-27kg.
- **Yellow:** W: 10-14kg | M: 16-22kg.
- **White:** W: 5-9kg | M: 8-15kg.

### WOD 2: Open 11.1 (14.1)

- **Metric:** Rounds completed (AMRAP).
- **Black:** Rx, ≥ 6 Rounds.
- **Red:** Rx, ≥ 5 Rounds.
- **Blue:** Scaled (15 DU, 15 Power Snatch [PS] 20/30kg), ≥ 5 Rounds.
- **Yellow:** Scaled (90 SU, 15 PS 15/20kg), ≥ 4 Rounds.
- **White:** Scaled (30 SU, 10 Hang PS/PS 10/15kg), ≥ 4 Rounds.

### WOD 3: Open 24.1

- **Metric:** Time to completion OR Reps completed.
- **Black:** Rx, < 11 min.
- **Red:** Rx, < 13 min.
- **Blue:** Rx, ≥ 144 reps.
- **Yellow:** Scaled (10/15kg), < 15 min.
- **White:** Scaled (7.5/12.5kg, step over DB allowed), < 15 min.

### WOD 4: Fight Gone Bad

- **Metric:** Total Reps.
- **Black:** Rx, ≥ 335 reps.
- **Red:** Rx, 285 - 334 reps.
- **Blue:** Rx, 225 - 284 reps.
- **Yellow:** Scaled (10/14 lbs, 20/30 kg), ≥ 250 reps. *(Note: 2nd/3rd attempt. After 300(M)/200(W) reps, user moves to Rx).*
- **White:** Scaled (10/14lbs at 8/9 ft, 10/20kg, Box Step Ups allowed), 200 - 250 reps. *(Note: First attempt only).*

### WOD 5: Helen

- **Metric:** Time to completion (Walking allowed, no rowing/biking).
- **Black:** Rx, W: < 12 min | M: < 11 min.
- **Red:** Rx, W: < 13 min | M: < 12 min.
- **Blue:** Rx, < 20 min.
- **Yellow:** Scaled (12-16/16-24kg, jump/RB pull ups max 1+1), ≥ 20 min.
- **White:** Scaled (< 12/16kg, russian swing allowed, ring row), ≥ 20 min.

### WOD 6: Weightlifting (Snatch + Clean & Jerk)

- **Metric:** Total Weight.
- **Black:** W: 60/75kg | M: 95/70kg. *(Note: Document lists M: 95/70kg, verify if this is a typo in source).*
- **Red:** W: 50/65kg | M: 70/85kg.
- **Blue:** W: 40/50kg | M: 55/65kg.
- **Yellow:** W: 25/40kg | M: 40/50kg.
- **White:** W: 15/25kg | M: 25/35kg.
- *Form Rules:* No muscle snatch/clean, no press out, no push press. White/Yellow must pause 1-2 seconds in power position.

### WOD 7: CrossFit Total (Back Squat, Press, Deadlift)

- **Metric:** Bodyweight (BW) Multipliers for 1 Rep Max.
- **Black:** BSQ: 1.6-1.85 BW | Press: 0.75-0.85 BW | DL: 1.75-2.0 BW.
- **Red:** BSQ: 1.4-1.75 BW | Press: 0.65-0.75 BW | DL: 1.6-1.85 BW.
- **Blue:** BSQ: 1.1-1.45 BW | Press: 0.5-0.55 BW | DL: 1.3-1.5 BW.
- **Yellow:** BSQ: 0.75-1.0 BW | Press: 0.4-0.45 BW | DL: 1.0-1.25 BW.
- **White:** BSQ: 0.5-0.75 BW | Press: 0.25-0.3 BW | DL: 0.85-1.0 BW.
- **Special Scoring Logic for CF Total:**
  - If 2 lifts fall into the same belt, the final score takes that majority belt (e.g., Black + Blue + Blue = Blue).
  - If all 3 lifts are different belts, the final score takes the median belt (e.g., Black + Yellow + Red = Red).

------

## 3. Milestone Workouts (Bonus Points)

### Milestone 1: Amanda

- **Black:** Rx, W: < 11 min | M: < 10 min.
- **Red:** Rx (BMU allowed), W: < 13 min | M: < 12 min.
- **Blue:** Scaled (RB BMU, Burpee C2B, 35/50kg), W: < 10 min | M: < 9 min.
- **Yellow:** Scaled (18-14-10 Jumping/RB Strict Pull Ups, PS paused + OHS 20/30kg), < 15 min.
- **White:** Scaled (18-14-10 Ring Row, HPS/PS paused 15/20 kg), < 15 min.

### Milestone 2: Murph

- **Black:** Rx, < 60 min.
- **Red:** Scaled (Individual, no vest, Rx gymnastics, partition allowed), < 60 min.
- **Blue:** Scaled volume (800m run, 75 Pull Ups, 150 Push Ups, 250 Air Squats, 800m run - partition allowed), < 60 min.
- **Yellow:** Scaled volume (800m run/1k row, 100 Pull Ups, 200 Push Ups, 300 Squats, 800m run/1k row). Reps halved if individual.
- **White:** Scaled volume (400m run/500m row, 75 Pull Ups, 100 Push Ups, 150 Squats, 400m run/500m row). Reps halved if individual.

# Technical Implementation

### 1. Firestore Database Schema

For a NoSQL database like Firestore, a relatively flat structure often works best, allowing for easy querying without deep nesting.

**Collection: `users`**

- `uid` (String) - Firebase Auth UID (Document ID)
- `displayName` (String)
- `email` (String)
- `role` (String) - 'athlete' or 'coach'
- `currentOverallBelt` (String) - e.g., 'Blue'
- `totalPoints` (Number)
- `lastUpdated` (Timestamp)

**Collection: `benchmark_scores`**

- `scoreId` (String) - Auto-generated Document ID
- `userId` (String) - Reference to `users.uid`
- `seasonId` (String) - e.g., '2026_season_1' (to handle the point reset rule)
- `wodName` (String) - e.g., 'Open 24.1'
- `rawScore` (String/Number) - e.g., '12:30' or '155'
- `scaleUsed` (String) - 'Rx', 'Scaled', etc.
- `beltEarned` (String) - e.g., 'Red'
- `pointsAwarded` (Number) - e.g., 4
- `dateRecorded` (Timestamp)

**Collection: `milestone_scores`** (For Amanda & Murph)

- *(Similar structure to `benchmark_scores`, but categorised separately since they act as bonus points rather than base requirements).*

------

### 2. SvelteKit Architecture & State Management

When instructing Claude via Aider, you'll want to lay down the law on how state and routing should be handled to avoid messy spaghetti code.

- **Auth State:** Use Svelte stores (e.g., `userStore`) to hold the Firebase Auth state globally, so the UI instantly reacts when a user logs in or out.
- **Routing:**
  - `/` (Landing/Login page)
  - `/dashboard` (Protected: Shows current belt, total points, and a summary of completed WODs)
  - `/log-score` (Protected: A form wizard to input a new score)
  - `/leaderboard` (Protected: Optional, if you want gym members to see where they stand)
- **Logic Isolation:** Keep the heavy "Belt Calculation" logic (the rules we defined in the previous step) *out* of the Svelte components. Instruct Claude to create a dedicated utility file (e.g., `src/lib/utils/beltCalculator.ts`) that takes a WOD name and a score, and returns the earned belt and points. This makes it infinitely easier to test and update.