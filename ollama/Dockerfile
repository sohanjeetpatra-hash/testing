# Bakes the two models this app needs into the image at build time, instead
# of pulling them at container start. This is deliberately simpler than an
# init-container/job ordering dance (no "wait for the pull job before
# starting the real service" coordination needed on any host) and it means
# a cloud build (which has normal internet access, unlike some sandboxes)
# does the one download that matters, rather than every container start.
# Trade-off: a much bigger image (~2GB) and a slower first build.
FROM ollama/ollama:latest

RUN (ollama serve &) && \
    sleep 5 && \
    ollama pull llama3.2:1b && \
    ollama pull nomic-embed-text && \
    pkill ollama

EXPOSE 11434
ENTRYPOINT ["ollama", "serve"]
