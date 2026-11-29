import net from "node:net"
import http from "node:http"

const SMTP_PORT = parseInt(process.env.SMTP_PORT || "1025", 10)
const HTTP_PORT = parseInt(process.env.HTTP_PORT || "1026", 10)

const deliveredEmails = []

// SMTP Server
const smtpServer = net.createServer((socket) => {
  let state = "INIT"
  let dataBuffer = ""
  let currentMail = {
    receivedAt: new Date().toISOString(),
    from: "",
    to: [],
    data: "",
    subject: "",
    token: null,
    link: null,
  }

  socket.write("220 SwiftDispatch-Test-SMTP Ready\r\n")

  socket.on("data", (chunk) => {
    const text = chunk.toString("utf-8")

    if (state === "DATA") {
      dataBuffer += text
      if (dataBuffer.includes("\r\n.\r\n")) {
        const parts = dataBuffer.split("\r\n.\r\n")
        currentMail.data = parts[0]

        // Parse subject
        const subMatch = currentMail.data.match(/Subject:\s*(.+)/i)
        if (subMatch) {
          currentMail.subject = subMatch[1].trim()
        }

        // Extract token & link
        const tokenMatch = currentMail.data.match(/token=([a-f0-9]{64})/i)
        if (tokenMatch) {
          currentMail.token = tokenMatch[1]
        }
        const linkMatch = currentMail.data.match(/https?:\/\/[^\s"'<>]+/i)
        if (linkMatch) {
          currentMail.link = linkMatch[0]
        }

        deliveredEmails.push({ ...currentMail })
        console.log(`[SMTP] Captured message for: ${currentMail.to.join(", ")} | Subject: ${currentMail.subject} | Token: ${currentMail.token ? currentMail.token.slice(0, 10) + "..." : "none"}`)

        state = "READY"
        dataBuffer = ""
        socket.write("250 OK Message accepted for delivery\r\n")
      }
      return
    }

    const lines = text.split("\r\n")
    for (const line of lines) {
      if (!line) continue
      const cmd = line.trim().toUpperCase()

      if (cmd.startsWith("EHLO") || cmd.startsWith("HELO")) {
        state = "READY"
        socket.write("250-SwiftDispatch-Test-SMTP\r\n250-PIPELINING\r\n250-AUTH LOGIN PLAIN\r\n250 OK\r\n")
      } else if (cmd.startsWith("AUTH LOGIN")) {
        state = "AUTH_USER"
        socket.write("334 VXNlcm5hbWU6\r\n") // Username:
      } else if (state === "AUTH_USER") {
        state = "AUTH_PASS"
        socket.write("334 UGFzc3dvcmQ6\r\n") // Password:
      } else if (state === "AUTH_PASS") {
        state = "READY"
        socket.write("235 2.7.0 Authentication successful\r\n")
      } else if (cmd.startsWith("AUTH PLAIN")) {
        state = "READY"
        socket.write("235 2.7.0 Authentication successful\r\n")
      } else if (cmd.startsWith("MAIL FROM:")) {
        const from = line.substring(10).replace(/[<>]/g, "").trim()
        currentMail.from = from
        socket.write("250 2.1.0 Sender OK\r\n")
      } else if (cmd.startsWith("RCPT TO:")) {
        const to = line.substring(8).replace(/[<>]/g, "").trim()
        currentMail.to.push(to)
        socket.write("250 2.1.5 Recipient OK\r\n")
      } else if (cmd === "DATA") {
        state = "DATA"
        dataBuffer = ""
        socket.write("354 Start mail input; end with <CRLF>.<CRLF>\r\n")
      } else if (cmd === "RSET") {
        state = "READY"
        currentMail = { receivedAt: new Date().toISOString(), from: "", to: [], data: "", subject: "", token: null, link: null }
        socket.write("250 2.0.0 Reset state OK\r\n")
      } else if (cmd === "NOOP") {
        socket.write("250 2.0.0 OK\r\n")
      } else if (cmd === "QUIT") {
        socket.write("221 2.0.0 Service closing transmission channel\r\n")
        socket.end()
      } else {
        socket.write("500 5.5.1 Unrecognized command\r\n")
      }
    }
  })

  socket.on("error", (err) => {
    // Ignore socket resets from client closures
  })
})

smtpServer.listen(SMTP_PORT, "127.0.0.1", () => {
  console.log(`[SMTP Server] Listening on 127.0.0.1:${SMTP_PORT}`)
})

// HTTP Control and Inspection Server
const httpServer = http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json")
  res.setHeader("Access-Control-Allow-Origin", "*")

  const url = new URL(req.url, `http://${req.headers.host}`)

  if (url.pathname === "/emails" && req.method === "GET") {
    res.writeHead(200)
    res.end(JSON.stringify(deliveredEmails, null, 2))
  } else if (url.pathname === "/emails/latest" && req.method === "GET") {
    const latest = deliveredEmails.length > 0 ? deliveredEmails[deliveredEmails.length - 1] : null
    res.writeHead(200)
    res.end(JSON.stringify(latest, null, 2))
  } else if (url.pathname === "/emails" && req.method === "DELETE") {
    deliveredEmails.length = 0
    res.writeHead(200)
    res.end(JSON.stringify({ success: true, count: 0 }))
  } else {
    res.writeHead(404)
    res.end(JSON.stringify({ error: "Not found" }))
  }
})

httpServer.listen(HTTP_PORT, "127.0.0.1", () => {
  console.log(`[Inspection API] Listening on http://127.0.0.1:${HTTP_PORT}/emails`)
})

process.on("SIGINT", () => {
  smtpServer.close()
  httpServer.close()
  process.exit(0)
})
