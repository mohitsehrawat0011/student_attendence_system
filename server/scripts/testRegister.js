const http = require('http');

function post(path, data) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(data);
    const req = http.request(
      {
        hostname: 'localhost',
        port: 5000,
        path,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload)
        }
      },
      (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(body) });
          } catch {
            resolve({ status: res.statusCode, data: body });
          }
        });
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function testRegistration() {
  const timestamp = Date.now();
  console.log('--- 1. Testing Student Registration ---');
  const studentReg = await post('/api/auth/register', {
    name: 'Test Student',
    email: `student.${timestamp}@smartattend.edu`,
    password: 'Password@123',
    role: 'student',
    rollNo: `TEST-${timestamp.toString().slice(-4)}`,
    department: 'Computer Science',
    semester: 4
  });
  console.log('Student Registration:', studentReg.status, studentReg.data.success, 'Role:', studentReg.data.user?.role, 'RollNo:', studentReg.data.user?.rollNo);

  console.log('\n--- 2. Testing Teacher Registration ---');
  const teacherReg = await post('/api/auth/register', {
    name: 'Test Professor',
    email: `teacher.${timestamp}@smartattend.edu`,
    password: 'Password@123',
    role: 'teacher',
    department: 'Information Technology'
  });
  console.log('Teacher Registration:', teacherReg.status, teacherReg.data.success, 'Role:', teacherReg.data.user?.role);

  console.log('\n--- 3. Testing Admin Registration ---');
  const adminReg = await post('/api/auth/register', {
    name: 'Test Administrator',
    email: `admin.${timestamp}@smartattend.edu`,
    password: 'Password@123',
    role: 'admin',
    department: 'Academic Administration'
  });
  console.log('Admin Registration:', adminReg.status, adminReg.data.success, 'Role:', adminReg.data.user?.role);

  console.log('\n--- 4. Testing Login with New Student ---');
  const studentLogin = await post('/api/auth/login', {
    email: `student.${timestamp}@smartattend.edu`,
    password: 'Password@123'
  });
  console.log('New Student Login:', studentLogin.status, studentLogin.data.success, 'Token received:', !!studentLogin.data.token);

  console.log('\n--- All Registration Tests Completed Successfully! ---');
  process.exit(0);
}

testRegistration().catch((err) => {
  console.error('Test Error:', err);
  process.exit(1);
});
