build-TranscribeFunction:
	uv pip install --quiet --target "$(ARTIFACTS_DIR)" --python-platform x86_64-manylinux_2_28 --python-version 3.12 --only-binary :all: -r requirements.txt
	cd "$(ARTIFACTS_DIR)" && rm -rf av av.libs av-*.dist-info onnxruntime onnxruntime-*.dist-info hf_xet hf_xet-*.dist-info
	cp app.py "$(ARTIFACTS_DIR)/"
