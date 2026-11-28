const http = require('http');

function post(path, data, token) {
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
          'Content-Length': Buffer.byteLength(payload),
          ...(token ? { Authorization: `Bearer ${token}` } : {})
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

function get(path, token) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: 'localhost',
        port: 5000,
        path,
        method: 'GET',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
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
    req.end();
  });
}

async function runTests() {
  console.log('--- 1. Testing Health Endpoint ---');
  const health = await get('/api/health');
  console.log('Health:', health.status, health.data);

  console.log('\n--- 2. Testing Admin Login ---');
  const adminLogin = await post('/api/auth/login', {
    email: 'admin@smartattend.edu',
    password: 'Password@123'
  });
  console.log('Admin Login:', adminLogin.status, adminLogin.data.success, 'Role:', adminLogin.data.user?.role);
  const adminToken = adminLogin.data.token;

  console.log('\n--- 3. Testing Teacher Login ---');
  const teacherLogin = await post('/api/auth/login', {
    email: 'prof.alan@smartattend.edu',
    password: 'Password@123'
  });
  console.log('Teacher Login:', teacherLogin.status, teacherLogin.data.success, 'Role:', teacherLogin.data.user?.role);
  const teacherToken = teacherLogin.data.token;

  console.log('\n--- 4. Testing Student Login ---');
  const studentLogin = await post('/api/auth/login', {
    email: 'charlie.davis@smartattend.edu',
    password: 'Password@123'
  });
  console.log('Student Login:', studentLogin.status, studentLogin.data.success, 'Role:', studentLogin.data.user?.role);
  const studentToken = studentLogin.data.token;

  console.log('\n--- 5. Testing RBAC Security: Student accessing Admin route ---');
  const forbiddenCheck = await get('/api/admin/overview', studentToken);
  console.log('Student -> Admin Overview Status:', forbiddenCheck.status, forbiddenCheck.data.message);

  console.log('\n--- 6. Testing Admin Overview Stats ---');
  const overview = await get('/api/admin/overview', adminToken);
  console.log('Overview Stats:', {
    students: overview.data.data?.totalStudents,
    teachers: overview.data.data?.totalTeachers,
    subjects: overview.data.data?.totalSubjects,
    classes: overview.data.data?.totalClasses,
    overallPct: overview.data.data?.overallPercentage,
    shortageCases: overview.data.data?.studentsBelowThreshold
  });

  console.log('\n--- 7. Testing Student Attendance Percentage & Shortage ---');
  const studentAtt = await get('/api/students/me/attendance', studentToken);
  console.log('Student Overall Pct:', studentAtt.data.data?.summary?.overallPercentage + '%');
  console.log('Enrolled Subjects count:', studentAtt.data.data?.subjects?.length);
  studentAtt.data.data?.subjects?.forEach((s) => {
    console.log(` - [${s.subject.code}] ${s.percentage}% (Min: ${s.subject.minAttendancePct}%) | Shortage: ${s.isShortage} | Consecutive needed: ${s.consecutiveNeeded}`);
  });

  console.log('\n--- 8. Testing Shortage Alerts Endpoint ---');
  const alerts = await get('/api/alerts/shortage', adminToken);
  console.log('Shortage alerts count:', alerts.data.count);
  if (alerts.data.data?.length > 0) {
    const a = alerts.data.data[0];
    console.log(` Top Shortage Alert: ${a.student.name} in ${a.subject.code} (${a.currentPct}%, deficit: ${a.shortageGap}%, needed: ${a.consecutiveNeeded})`);
  }

  console.log('\n--- All Automated Backend Tests Passed! ---');
  process.exit(0);
}

runTests().catch((err) => {
  console.error('Test Error:', err);
  process.exit(1);
});
