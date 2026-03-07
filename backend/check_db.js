import mongoose from "mongoose";
import fs from "fs";

mongoose.connect('mongodb://127.0.0.1:27017/petpooja_db')
  .then(async () => {
    try {
      const db = mongoose.connection.db;
      const report = await db.collection("analysisreports").findOne(
        {}, 
        { sort: { generatedAt: -1 } }
      );
      
      const combos = report?.combos || [];
      console.log("Combo length in DB:", combos.length);
      
      fs.writeFileSync("report_check.json", JSON.stringify({
        combos: combos.length,
        combo_summary: report?.combo_summary
      }, null, 2));

      process.exit(0);
    } catch (e) {
      console.error(e);
      process.exit(1);
    }
  });
