# workflows/comfy (local only — never deployed to Vercel)

API-format ComfyUI workflows the `comfyui` skill submits to your local ComfyUI
Desktop server (`127.0.0.1:8188`). These are specific to YOUR models and custom
nodes, so you export them from ComfyUI — they are not committed as working graphs here.

## How to add a workflow
1. Build the graph in ComfyUI Desktop.
2. **Save (API Format)** → save as one of these names in this folder:

| File | Job |
|------|-----|
| `animate-photo.json` | Animate a still photo into a short clip |
| `b-roll.json` | Generate B-roll |
| `background.json` | Generate / replace a background |
| `upscale.json` | Upscale an image or frame |

3. Run it:
```
python -I ~/.claude/skills/comfyui/run_workflow.py animate-photo --set 10.image=C:/path/photo.png
```

If ComfyUI is not running, the skill returns the `asset_note "ComfyUI needed"` and
the post stays a draft. Outputs are AI-generated → set `ai_generated: true` and keep
"Turn on AI label on upload" in the post's `asset_note`. Never render AI people shown
as real students, customers or photographers.
