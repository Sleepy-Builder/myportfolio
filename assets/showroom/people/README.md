# Showroom visitors — adding real Mixamo people

Until these files exist, the showroom uses the stand-in mannequin in `standin/`.
As soon as `walking.fbx` is present, it switches to your Mixamo people automatically.

## 1. Characters (2–3 of them)

1. Go to https://www.mixamo.com and sign in (free Adobe account).
2. Open the **Characters** tab and pick realistic people in everyday or business-casual clothes.
3. With a character selected, click **Download**:
   - Format: **FBX Binary (.fbx)**
   - Pose: **T-pose**
4. Save them in this folder as `person1.fbx`, `person2.fbx` and `person3.fbx`.

## 2. Animations (download these once; they work for every character)

Select any one character, then on the **Animations** tab:

| Search for | Settings before downloading | Save as |
|---|---|---|
| **Walking** | tick **In Place** | `walking.fbx` |
| **Idle** (a calm, natural one) | — | `idle.fbx` |

When downloading each animation, choose **FBX Binary**, **Skin: Without Skin**, **30 fps**.

## 3. Check it

Double-click `Open Showroom.bat` in the project folder and wait for a visitor to walk in.
Heights, walking speed and foot placement are measured automatically.

## Notes

- Each character with textures is roughly 5–15 MB. Two or three is plenty.
- Mixamo's terms let you use the characters in your projects, including on a public website.
  Their terms don't allow redistributing the raw character files as a stand-alone asset pack.
