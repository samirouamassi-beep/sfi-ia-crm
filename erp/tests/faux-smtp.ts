// Serveur SMTP minimal pour les tests : garde les messages reçus, n'envoie rien.
import { createServer } from "node:net";

export function fauxSmtp(port: number, motDePasse = "secret") {
  const messages: { a: string; brut: string }[] = [];
  const serveur = createServer((s) => {
    let tampon = "", donnees = false, a = "";
    s.on("error", () => {});
    s.write("220 test\r\n");
    s.on("data", (d) => {
      tampon += d.toString("utf8");
      for (;;) {
        const fin = donnees ? tampon.indexOf("\r\n.\r\n") : tampon.indexOf("\r\n");
        if (fin < 0) return;
        const l = tampon.slice(0, fin);
        tampon = tampon.slice(fin + (donnees ? 5 : 2));
        if (donnees) { donnees = false; messages.push({ a, brut: l }); s.write("250 ok\r\n"); }
        else if (/^EHLO/i.test(l)) s.write("250-test\r\n250 AUTH PLAIN\r\n");
        else if (/^AUTH PLAIN/i.test(l)) s.write(Buffer.from(l.slice(11), "base64").toString().endsWith(`\0${motDePasse}`) ? "235 ok\r\n" : "535 refus\r\n");
        else if (/^RCPT TO/i.test(l)) { a = /<(.*)>/.exec(l)![1]; s.write("250 ok\r\n"); }
        else if (/^DATA/i.test(l)) { donnees = true; s.write("354 ok\r\n"); }
        else if (/^QUIT/i.test(l)) s.end("221 ok\r\n");
        else s.write("250 ok\r\n");
      }
    });
  });
  return new Promise<{ messages: typeof messages; fermer: () => void }>((ok) => serveur.listen(port, "127.0.0.1", () => ok({ messages, fermer: () => serveur.close() })));
}
