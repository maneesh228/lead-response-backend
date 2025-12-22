require("dotenv").config();
const connectDB = require("./db/connect");
const Staff = require("./models/Staff");

const createAdmin = async () => {
  try {
    await connectDB();
    
    // Check if admin already exists
    const existingAdmin = await Staff.findOne({ email: "admin@example.com" });
    if (existingAdmin) {
      console.log("Admin user already exists!");
      process.exit(0);
    }
    
    const admin = new Staff({
      name: "Admin User",
      email: "admin@example.com",
      password: "admin123",
      role: "admin"
    });

    await admin.save();
    console.log(" Admin user created successfully!");
    console.log("Email: admin@example.com");
    console.log("Password: admin123");
    process.exit(0);
  } catch (error) {
    console.error("Error creating admin:", error);
    process.exit(1);
  }
};

createAdmin();
