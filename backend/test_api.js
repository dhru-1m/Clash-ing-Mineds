import axios from 'axios';
import fs from 'fs';
import FormData from 'form-data';
import path from 'path';

async function testUpload() {
    try {
        console.log("Logging in...");
        const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
            email: 'admin@gmail.com',
            password: 'admin123'
        });
        
        const cookie = loginRes.headers['set-cookie'] ? loginRes.headers['set-cookie'][0] : '';
        console.log("Got cookie.");

        const formData = new FormData();
        formData.append('menuFile', fs.createReadStream(path.resolve('../data/menu.csv')));
        formData.append('salesFile', fs.createReadStream(path.resolve('../data/sales.csv')));

        console.log("Uploading files...");
        const uploadRes = await axios.post('http://localhost:5000/api/analysis/upload', formData, {
            headers: {
                ...formData.getHeaders(),
                Cookie: cookie
            }
        });

        console.log("Upload response:", uploadRes.data.message);
        
        console.log("Fetching latest report...");
        const latestRes = await axios.get('http://localhost:5000/api/analysis/latest', {
            headers: { Cookie: cookie }
        });

        const combos = latestRes.data.combos || [];
        console.log("Combos in latest report:", combos.length);
        if (combos.length > 0) {
           console.log("First combo name:", combos[0].combo_name);
        }

    } catch (e) {
        console.error("Error:", e.response ? e.response.data : e.message);
    }
}

testUpload();
