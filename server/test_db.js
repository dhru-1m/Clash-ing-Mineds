import mongoose from 'mongoose';

console.log('Testing MongoDB connection...');
try {
    await mongoose.connect('mongodb://localhost:27017/petpooja_pulse', { serverSelectionTimeoutMS: 3000 });
    console.log('MongoDB connected successfully!');
    await mongoose.disconnect();
    console.log('Done');
} catch (e) {
    console.error('MongoDB connection failed:', e.message);
}
process.exit(0);
