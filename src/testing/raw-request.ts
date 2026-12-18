// A request written by hand on a socket, for request targets `fetch` won't send as they are (`//`, `//x`): a sign-in's
// listener must answer them and go on waiting, since any page or program on this computer can send one.
import { connect } from "node:net";

/** The status code a listener on 127.0.0.1 answers `GET <target>` with. */
export function rawStatus(port: number, target: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, "127.0.0.1", () => socket.write(`GET ${target} HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nConnection: close\r\n\r\n`));
    let answer = "";
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => (answer += chunk));
    socket.on("error", reject);
    socket.on("end", () => {
      const status = /^HTTP\/1\.1 (\d{3})/.exec(answer)?.[1];
      if (status) resolve(Number(status));
      else reject(new Error(`no status line in ${JSON.stringify(answer.slice(0, 80))}`));
    });
  });
}
