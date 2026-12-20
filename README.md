# Andaaz Se
Turns a narrated cooking video into a recipe that keeps the cook's words.

Status: deployed on AWS (speech to text with Whisper in Lambda, Amazon Nova Pro on Bedrock). Cook mode has voice, camera checks and timers. See `PLAN.md`.

## Test
    PYTHONPATH=backend/shared:backend python3.12 -m unittest discover -s tests -t .

## Deploy (needs AWS CLI, SAM CLI, Python 3.12)
    sam build && sam deploy --guided

AI tools used: Claude Code.

## Website
    cd web && npm install && npm run dev
Without `VITE_API_URL` it shows made-up example data. To connect, copy `env.example` to `.env.local`.

## Sample recipe
After deploying, upload the demo video to the bucket as `uploads/sample.mp4`, then set `VITE_SAMPLE_ID=sample`.
