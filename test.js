const axios = require('axios');

const API_URL = 'http://localhost:3000/api';

async function runTests() {
  console.log('--- Starting Tests ---');
  let adminToken, customerToken, customerId, deviceId;

  try {
    // 1. Admin Login
    console.log('\n--- 1. Admin Login ---');
    const adminRes = await axios.post(`${API_URL}/auth/login`, { username: 'admin', password: 'admin123' });
    adminToken = adminRes.data.token;
    console.log('Admin logged in:', adminRes.data);

    // 2. Register Customer
    console.log('\n--- 2. Register Customer ---');
    try {
      const regRes = await axios.post(`${API_URL}/auth/register`, { username: 'testuser', password: 'password123' });
      console.log('Customer registered:', regRes.data);
    } catch (e) {
      if (e.response && e.response.status === 400) {
        console.log('Customer already exists (which is fine for this test)');
      } else {
        throw e;
      }
    }

    // 3. Customer Login
    console.log('\n--- 3. Customer Login ---');
    const custRes = await axios.post(`${API_URL}/auth/login`, { username: 'testuser', password: 'password123' });
    customerToken = custRes.data.token;
    customerId = JSON.parse(Buffer.from(customerToken.split('.')[1], 'base64')).id;
    console.log('Customer logged in:', custRes.data);

    // 4. Admin Registers ESP32 and assigns to user
    console.log('\n--- 4. Admin Registers ESP32 ---');
    deviceId = 'ESP32-TEST-' + Math.floor(Math.random() * 10000);
    const devRes = await axios.post(`${API_URL}/admin/devices`, 
      { device_id: deviceId, name: 'Living Room Sensor', user_id: customerId },
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    console.log('Device registered:', devRes.data);

    // 5. ESP32 sends temperature update
    console.log('\n--- 5. ESP32 Sends Update ---');
    const espRes = await axios.post(`${API_URL}/esp32/update`, { deviceId: deviceId, temperature: 22.5 });
    console.log('ESP32 update response (initial button states):', espRes.data);

    // 6. Customer reads device status
    console.log('\n--- 6. Customer Reads Status ---');
    const getDevRes = await axios.get(`${API_URL}/customer/devices/${deviceId}/status`, {
      headers: { Authorization: `Bearer ${customerToken}` }
    });
    console.log('Customer reads status:', getDevRes.data);

    // 7. Customer toggles a button
    console.log('\n--- 7. Customer Toggles Button ---');
    const toggleRes = await axios.post(`${API_URL}/customer/devices/${deviceId}/toggle`, 
      { button: 1, state: true },
      { headers: { Authorization: `Bearer ${customerToken}` } }
    );
    console.log('Toggle response:', toggleRes.data);

    // 8. ESP32 sends another update and sees the new button state
    console.log('\n--- 8. ESP32 Sends Another Update ---');
    const espRes2 = await axios.post(`${API_URL}/esp32/update`, { deviceId: deviceId, temperature: 23.0 });
    console.log('ESP32 update response (new button states):', espRes2.data);

    console.log('\n--- All Tests Passed Successfully! ---');

  } catch (err) {
    console.error('Test failed:', err.response ? err.response.data : err.message);
  }
}

runTests();
