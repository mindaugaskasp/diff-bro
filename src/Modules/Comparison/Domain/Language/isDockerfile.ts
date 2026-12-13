const FROM_LINE = /^FROM\s+\S+/iu
const INSTRUCTION =
  /^(RUN|CMD|COPY|ADD|ENV|WORKDIR|ENTRYPOINT|EXPOSE|ARG|LABEL|USER|VOLUME|HEALTHCHECK|SHELL|STOPSIGNAL|ONBUILD|MAINTAINER)\b/imu

// FROM as the first real line, and an instruction on a line of its own.
export function isDockerfile(text: string): boolean {
  const first = text
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line !== '' && !line.startsWith('#'))
  return first !== undefined && FROM_LINE.test(first) && INSTRUCTION.test(text)
}
