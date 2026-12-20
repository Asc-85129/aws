# Running Nuskha on your machine

Commands are for macOS (Terminal).

## What is in this folder
| Path | What it is |
| --- | --- |
| `web/` | The website (React, TypeScript, Vite) |
| `web/src/pages/` | `Landing.tsx` (first page), `Learn.tsx` (video, captions, chef) |
| `web/src/components/` | Chef panel and figure, voice, captions, recipe card |
| `backend/functions/` | API and recipe pipeline Lambdas |
| `backend/shared/common/` | Prompts, kitchen words, recipe rules, credit guard |
| `backend/clips/` | Cuts audio and clips (ffmpeg) |
| `backend/transcribe/` | Whisper speech to text |
| `statemachine/` | Step Functions pipeline |
| `template.yaml` | Everything on AWS (SAM) |
| `tests/` | Backend tests |

## 1. Get the code
    git clone https://github.com/Asc-85129/aws.git
    cd aws

## 2. Run the website (uses the existing backend)
Install Node 22 from https://nodejs.org, then:

    cd web
    npm install
    echo "VITE_API_URL=https://1mjqrjpg8j.execute-api.ap-south-1.amazonaws.com" > .env.local
    npm run dev -- --port 5173 --strictPort

Open http://localhost:5173, or a ready recipe:
http://localhost:5173/#u-8e8488e557ba4f6792043d140f77ece8

Keep port 5173: the backend only accepts that address. Uploads and questions use the
backend owner's AWS credits. Uploads are deleted after 7 days.

## 3. Run the tests
Install uv and Python 3.12 (run from the project folder):

    curl -LsSf https://astral.sh/uv/install.sh | sh
    # open a new Terminal window, then
    uv python install 3.12
    PYTHONPATH=backend/shared:backend python3.12 -m unittest discover -s tests -t .

A printed "credit check failed" line is expected; the last line should say OK.

## 4. Change the backend (needs your own AWS account)
Install the AWS CLI (https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)
and SAM CLI (https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html).
In the Bedrock console (ap-south-1), check that Amazon Nova Pro is available to you.

    aws login --region ap-south-1
    eval "$(aws configure export-credentials --format env)"
    sam build
    sam deploy --stack-name andaaz-se --region ap-south-1 --resolve-s3 \
      --capabilities CAPABILITY_IAM \
      --parameter-overrides ModelId=apac.amazon.nova-pro-v1:0 WebOrigin=http://localhost:5173

Put the API address printed at the end into `web/.env.local`, restart the website, and upload
an MP4. Processing a 7 minute video takes about 9 minutes.

The app pauses AI calls when AWS credits fall to $50 (`CREDIT_FLOOR` in `template.yaml` and
`backend/shared/common/budget.py`). It also pauses if it cannot read a credit balance.

## 5. Send changes back
    git pull --rebase
    git add .
    git commit -m "describe the change"
    git push

Never commit `.env` files, AWS keys or videos.

## Known problems
- Transcription can mis-hear words and lose amounts; check amounts against the video.
- Some explanations come out in the wrong language or are too short.
- `web/src/game/` is an unused earlier experiment (`#play`).
