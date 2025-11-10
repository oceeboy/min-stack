// WebSocket implementation using only Node.js built-ins
const crypto = require('crypto');
const { EventEmitter } = require('events');

class WebSocketServer extends EventEmitter {
  constructor(options = {}) {
    super();
    this.clients = new Set();
    this.rooms = new Map();
    this.port = options.port || 8080;
  }

  // Simple WebSocket upgrade handling
  handleUpgrade(request, socket, head) {
    const key = request.headers['sec-websocket-key'];
    if (!key) {
      socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
      return;
    }

    // WebSocket handshake
    const acceptKey = this.generateAcceptKey(key);
    const responseHeaders = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${acceptKey}`,
      '\r\n'
    ].join('\r\n');

    socket.write(responseHeaders);

    const client = new WebSocketClient(socket);
    this.clients.add(client);

    client.on('message', (message) => {
      this.emit('message', client, message);
    });

    client.on('close', () => {
      this.clients.delete(client);
      this.emit('disconnect', client);
    });

    this.emit('connection', client);
  }

  generateAcceptKey(key) {
    const magicString = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
    return crypto
      .createHash('sha1')
      .update(key + magicString)
      .digest('base64');
  }

  // Broadcast to all clients
  broadcast(message) {
    const data = JSON.stringify(message);
    this.clients.forEach(client => {
      if (client.isAlive) {
        client.send(data);
      }
    });
  }

  // Room management
  joinRoom(client, roomName) {
    if (!this.rooms.has(roomName)) {
      this.rooms.set(roomName, new Set());
    }
    this.rooms.get(roomName).add(client);
    client.room = roomName;
  }

  leaveRoom(client) {
    if (client.room && this.rooms.has(client.room)) {
      this.rooms.get(client.room).delete(client);
      if (this.rooms.get(client.room).size === 0) {
        this.rooms.delete(client.room);
      }
      client.room = null;
    }
  }

  // Send to room
  sendToRoom(roomName, message) {
    const room = this.rooms.get(roomName);
    if (room) {
      const data = JSON.stringify(message);
      room.forEach(client => {
        if (client.isAlive) {
          client.send(data);
        }
      });
    }
  }
}

class WebSocketClient extends EventEmitter {
  constructor(socket) {
    super();
    this.socket = socket;
    this.isAlive = true;
    this.room = null;

    socket.on('data', (buffer) => {
      const message = this.parseFrame(buffer);
      if (message) {
        this.emit('message', message);
      }
    });

    socket.on('close', () => {
      this.isAlive = false;
      this.emit('close');
    });

    socket.on('error', (error) => {
      this.isAlive = false;
      this.emit('error', error);
    });
  }

  send(data) {
    if (!this.isAlive) return;

    const message = typeof data === 'string' ? data : JSON.stringify(data);
    const frame = this.createFrame(message);
    this.socket.write(frame);
  }

  close() {
    this.isAlive = false;
    this.socket.end();
  }

  // Simple WebSocket frame parsing (basic implementation)
  parseFrame(buffer) {
    if (buffer.length < 2) return null;

    const firstByte = buffer[0];
    const secondByte = buffer[1];

    const isFinalFrame = (firstByte & 0x80) === 0x80;
    const opcode = firstByte & 0x0f;
    const isMasked = (secondByte & 0x80) === 0x80;
    let payloadLength = secondByte & 0x7f;

    let offset = 2;

    if (payloadLength === 126) {
      payloadLength = buffer.readUInt16BE(offset);
      offset += 2;
    } else if (payloadLength === 127) {
      // For simplicity, we'll limit to smaller messages
      return null;
    }

    if (isMasked) {
      const maskKey = buffer.slice(offset, offset + 4);
      offset += 4;
      const payload = buffer.slice(offset, offset + payloadLength);
      
      // Unmask payload
      for (let i = 0; i < payload.length; i++) {
        payload[i] ^= maskKey[i % 4];
      }
      
      return payload.toString('utf8');
    } else {
      return buffer.slice(offset, offset + payloadLength).toString('utf8');
    }
  }

  // Create WebSocket frame (basic implementation)
  createFrame(message) {
    const payload = Buffer.from(message, 'utf8');
    const payloadLength = payload.length;

    let frame;
    if (payloadLength < 126) {
      frame = Buffer.allocUnsafe(2);
      frame[0] = 0x81; // FIN + text frame
      frame[1] = payloadLength;
    } else if (payloadLength < 65536) {
      frame = Buffer.allocUnsafe(4);
      frame[0] = 0x81;
      frame[1] = 126;
      frame.writeUInt16BE(payloadLength, 2);
    } else {
      // For simplicity, we'll limit message size
      throw new Error('Message too large');
    }

    return Buffer.concat([frame, payload]);
  }
}

module.exports = { WebSocketServer, WebSocketClient };
