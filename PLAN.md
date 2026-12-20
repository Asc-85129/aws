# Andaaz Se: complete build plan

**Goal:** upload a Hindi cooking video, get a recipe that keeps the cook's words and shows what "thoda sa" looks like.
**Dates:** Fri 18 to Sun 20 Dec. Deadline midnight IST Sunday; submit by 8 PM.
**Video:** no recording by us. Use a Creative Commons or permitted real video. Last resort: licensed footage with a Polly voice, disclosed.
**Accuracy:** each phase ends with a check. These steps have not been run yet, and AI output can be wrong, so the app shows its source and says "can't tell".

## Words used
- **S3:** stores videos, clips and images.
- **Lambda:** runs small pieces of Python on demand.
- **API Gateway:** the web address the app calls.
- **Step Functions:** runs the processing steps in order, with retries.
- **Whisper:** open-source model that turns speech into text with a time for each word; runs inside Lambda.
- **Bedrock:** AWS service that runs the AI model.
- **Strands Agents:** AWS open-source Python library for calling the model as an agent.
- **DynamoDB:** database for recipes and their status.
- **Amplify Hosting:** puts the website online.
- **SAM:** describes all AWS resources in one file and deploys them.
- **ffmpeg:** cuts clips and frames from video.
- **Presigned upload:** a short-lived permission to send a file straight to S3.
- **Cue:** a vague phrase such as "thoda sa", "itna" or "aise ho jaye".

## How it flows
- Browser asks the API for an upload permission, then sends the video to S3.
- Step Functions runs: transcribe, structure, cut clips, describe cues, save.
- Browser checks status, then shows the recipe.
- Pan check: photo and stage frames go to Bedrock, which returns stage, reason and next action.

## Folders
- `template.yaml`, `statemachine/`: infrastructure and workflow.
- `backend/common/`: recipe format, S3, database and Bedrock helpers, written once and reused.
- `backend/functions/`: one folder per step.
- `web/src/`: `api/`, `components/`, `pages/`.
- `tests/`, `samples/`, `README.md`, `SOURCES.md`, `LICENSE`.

## Phase 0: accounts and tools (Friday)
1. Verify student status on AWS Builder Center and check in to Winter Hacks.
2. Create a public GitHub repo and commit today.
3. Turn on MFA, create a non-root user, set a billing alert, request credits.
4. Install AWS CLI, SAM CLI, Docker, Python 3.12, Node and ffmpeg.
5. Run `aws configure` with region `ap-south-1`.
- **Check:** `aws sts get-caller-identity` shows your user.

## Phase 1: test the risky parts (Friday)
6. Send the permission request or find a Creative Commons video; record it in SOURCES.md.
7. Meanwhile use any licensed Hindi cooking clip as the test file.
8. Run Whisper (Hindi, word timestamps) on it and read the result.
9. In the Bedrock console, send a test image to a model available from your region; note its ID.
- **Check:** you can read the transcript, and the model tells raw from cooked stages. If it can't, pan check becomes side-by-side with a checklist.

## Phase 2: data format and shared code (Friday night)
10. Define the recipe once: title, ingredients, steps, cues and stages.
11. Each step and cue stores original words, start and end time, clip, estimate and confidence.
12. A missing quantity stays empty; an estimate is always labelled "looks like".
13. Write shared helpers and tests for the format.
- **Check:** tests pass on a hand-written sample recipe.

## Phase 3: AWS pipeline (Saturday morning)
14. In SAM, define a private bucket, table, API, functions and state machine.
15. Upload function returns a presigned POST with a size limit; set bucket CORS.
16. Start the workflow when the upload is complete.
17. Transcribe: a Lambda runs Whisper and saves the words and times to S3.
18. Structure: the Strands agent returns recipe JSON pointing to word numbers; code turns those into times.
19. Validate the JSON and retry once if it fails.
20. Clips: an ffmpeg container Lambda cuts a loop and 3 to 5 frames per cue.
21. Describe: the model explains each cue from its frames, or says "can't tell".
22. Save the recipe; record failures as a status the user can see.
23. Run `sam build`, then `sam deploy --guided`.
- **Check:** one upload becomes a saved recipe on AWS.

## Phase 4: website (Saturday afternoon)
24. Create it: `npm create vite@latest web -- --template react-ts`.
25. Home: upload, plus a ready sample recipe needing no login.
26. Progress: show the current step.
27. Recipe: steps, looping clips, Thoda Lens cards, "hear the original".
28. Pan check: take a photo, show your pan beside the matching stage.
29. Add loading and error messages; deploy with Amplify Hosting.
- **Check:** a friend completes it on a phone without help.

## Phase 5: quality, safety, scale (Sunday morning)
30. Test pan check on images that are not from the input video; record the results.
31. Compare every ingredient and quantity with the audio by hand.
32. Add API throttling, narrow permissions, private storage and auto-delete for uploads, keeping the sample.
33. Scale: functions run on demand, cues run in parallel with a concurrency limit, database is on-demand.
34. Efficiency: send only cue frames to the model; process each video once; pass S3 keys between steps.
35. Measure time and cost per recipe. Freeze features at noon.
- **Check:** tests pass and a bad upload shows a clear message.

## Phase 6: submit (Sunday afternoon)
36. README: problem, diagram, setup, results, limits and AI tools used, including Claude Code.
37. Video under 3 minutes: problem, upload, recipe, Thoda Lens, pan check, AWS.
38. Check the repo and YouTube link signed out.
39. Submit the writeup and form by 8 PM.

## If behind
- Drop in this order: Ask Dadi, cook mode, second recipe. Keep upload, recipe, cues and pan check.
