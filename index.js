require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const operationRoutes = require('./routes/operationRoutes');
const customerRoutes = require('./routes/customerRoutes');
const esp32Routes = require('./routes/esp32Routes');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: '*' }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use(express.static('public'));

// Store connected devices and clients
const connectedDevices = {}; // deviceId -> socket

io.on('connection', (socket) => {
  socket.on('register-device', (deviceId) => {
    connectedDevices[deviceId] = socket;
    socket.deviceId = deviceId;
    console.log(`Device ${deviceId} connected via WebSocket`);
  });

  socket.on('register-mobile', (data) => {
    const deviceId = data?.deviceId;
    if (deviceId) {
      socket.join(`device:${deviceId}`);
      socket.mobileDeviceId = deviceId;
    } else {
      socket.join('all-devices');
    }
    console.log(`Mobile client connected${deviceId ? ` for device ${deviceId}` : ''}`);
  });

  socket.on('disconnect', () => {
    if (socket.deviceId && connectedDevices[socket.deviceId] === socket) {
      delete connectedDevices[socket.deviceId];
      console.log(`Device ${socket.deviceId} disconnected`);
    }
  });
});

// Make io accessible to routes
app.set('io', io);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/operation', operationRoutes);
app.use('/api/customer', customerRoutes);
app.use('/api/esp32', esp32Routes);

// Basic health check
app.get('/', (req, res) => {
  res.json({ status: 'ESP32 Backend is running' });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
