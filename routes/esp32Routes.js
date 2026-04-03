const express = require('express');
const db = require('../db');
const router = express.Router();

// ESP32 reports all 6 button states and gets relay states back
router.post('/report', (req, res) => {
  const { deviceId, button1, button2, button3, button4, button5, button6, temperature } = req.body;

  if (!deviceId) {
    return res.status(400).json({ message: 'deviceId is required' });
  }

  db.query(`SELECT * FROM devices WHERE device_id = ?`, [deviceId], (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });

    if (results.length === 0) {
      return res.status(404).json({ message: 'Device not registered' });
    }

    const updateFields = [];
    const updateValues = [];

    if (typeof button1 === 'boolean') { updateFields.push('button1_state = ?'); updateValues.push(button1); }
    if (typeof button2 === 'boolean') { updateFields.push('button2_state = ?'); updateValues.push(button2); }
    if (typeof button3 === 'boolean') { updateFields.push('button3_state = ?'); updateValues.push(button3); }
    if (typeof button4 === 'boolean') { updateFields.push('button4_state = ?'); updateValues.push(button4); }
    if (typeof button5 === 'boolean') { updateFields.push('button5_state = ?'); updateValues.push(button5); }
    if (typeof button6 === 'boolean') { updateFields.push('button6_state = ?'); updateValues.push(button6); }
    if (typeof temperature === 'number') { updateFields.push('temperature = ?'); updateValues.push(temperature); }

    updateFields.push('last_seen = CURRENT_TIMESTAMP');
    updateValues.push(deviceId);

    const query = `UPDATE devices SET ${updateFields.join(', ')} WHERE device_id = ?`;

    db.query(query, updateValues, (updateErr) => {
      if (updateErr) return res.status(500).json({ message: 'Error updating device data' });

      db.query(`SELECT * FROM devices WHERE device_id = ?`, [deviceId], (err2, deviceResults) => {
        if (err2) return res.status(500).json({ message: 'Server error' });

        const device = deviceResults[0];
        const response = {
          relay1: !!device.relay1_state,
          relay2: !!device.relay2_state
        };

        // Emit real-time update to all mobile clients watching this device
        const io = req.app.get('io');
        io.to(`device:${deviceId}`).to('all-devices').emit('device-update', {
          deviceId,
          button1: !!device.button1_state,
          button2: !!device.button2_state,
          button3: !!device.button3_state,
          button4: !!device.button4_state,
          button5: !!device.button5_state,
          button6: !!device.button6_state,
          relay1: !!device.relay1_state,
          relay2: !!device.relay2_state,
          temperature: device.temperature
        });

        res.json(response);
      });
    });
  });
});

// ESP32 polls for relay states
router.get('/relay-states/:deviceId', (req, res) => {
  const { deviceId } = req.params;

  db.query(`SELECT relay1_state, relay2_state FROM devices WHERE device_id = ?`, [deviceId], (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });
    if (results.length === 0) return res.status(404).json({ message: 'Device not found' });

    res.json({
      relay1: !!results[0].relay1_state,
      relay2: !!results[0].relay2_state
    });
  });
});

module.exports = router;
