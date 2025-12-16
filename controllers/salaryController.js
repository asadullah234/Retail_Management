const Salary = require('../models/Salary');
const Attendance = require('../models/Attendance');
const User = require('../models/User');

// --- Helper Function (Internal Use) ---
const calculateDeduction = (staff, absentDays, additionalDeduction = 0) => {
    if (staff.workingDays === 0) return { deduction: 0, finalSalary: staff.baseSalary };
    
    const perDaySalary = staff.baseSalary / staff.workingDays;
    const absentDeduction = absentDays * perDaySalary; // ✅ FIXED: Was "absenteDeduction"
    const totalDeduction = absentDeduction + additionalDeduction;
    const finalSalary = staff.baseSalary - totalDeduction;
    
    return { totalDeduction, finalSalary, perDaySalary };
};

// --- CRUD Functions ---

// POST /api/salaries/calculate
exports.createOrCalculateSalary = async (req, res) => {
    try {
        const { staffId, month, year } = req.body;

        const staff = await User.findById(staffId);
        if (!staff || !staff.baseSalary || !staff.workingDays) {
            return res.status(400).json({ message: "Staff or required salary data not found." });
        }

        const start = new Date(year, month - 1, 1);
        const end = new Date(year, month, 0);

        const attendanceRecords = await Attendance.find({
            staff: staffId,
            date: { $gte: start, $lte: end }
        });

        let absentDays = 0;
        attendanceRecords.forEach(a => {
            if (!a.checkIn || (a.hoursWorked && a.hoursWorked < 7)) {
                absentDays += 1;
            }
        });
        
        // Use helper to calculate initial salary
        const { totalDeduction, finalSalary, perDaySalary } = 
            calculateDeduction(staff, absentDays); 

        const salary = await Salary.findOneAndUpdate(
            { staff: staffId, month, year },
            {
                staff: staffId, 
                month, 
                year,
                baseSalary: staff.baseSalary,
                perDaySalary,
                absentDays,
                deduction: totalDeduction, // Initial deduction
                finalSalary, // Initial final salary
                status: 'draft'
            },
            { new: true, upsert: true }
        );

        const populatedSalary = await Salary.findById(salary._id).populate('staff', 'name');
        res.json({ success: true, salary: populatedSalary });
    } catch (err) {
        console.error("Create/Calculate Salary Error:", err);
        res.status(500).json({ message: err.message });
    }
};

// GET /api/salaries
exports.getSalaries = async (req, res) => {
    try {
        const salaries = await Salary.find()
            .populate('staff', 'name baseSalary workingDays')
            .sort({ year: -1, month: -1 });
        
        res.json({ success: true, salaries });
    } catch (err) {
        console.error("Get Salaries Error:", err);
        res.status(500).json({ message: err.message });
    }
};

// PUT /api/salaries/:salaryId (Manual Update of Draft)
exports.updateSalary = async (req, res) => {
    try {
        const { salaryId } = req.params;
        const { absentDays, deduction } = req.body; 

        const salary = await Salary.findById(salaryId).populate('staff', 'baseSalary workingDays');
        if (!salary) return res.status(404).json({ message: "Salary not found" });
        if (salary.status !== 'draft') {
            return res.status(400).json({ message: "Only draft salaries can be updated." });
        }

        // Recalculate based on new absent days / total deduction
        const staff = salary.staff;
        const perDaySalary = staff.baseSalary / staff.workingDays;
        const finalSalary = staff.baseSalary - deduction;

        salary.absentDays = absentDays;
        salary.deduction = deduction;
        salary.finalSalary = finalSalary;
        await salary.save();
        
        const populatedSalary = await salary.populate('staff', 'name');

        res.json({ success: true, salary: populatedSalary });
    } catch (err) {
        console.error("Update Salary Error:", err);
        res.status(500).json({ message: err.message });
    }
};


// PUT /api/salaries/:salaryId/finalize
exports.finalizeSalary = async (req, res) => {
    try {
        const { salaryId } = req.params;
        const salary = await Salary.findByIdAndUpdate(
            salaryId, 
            { status: 'finalized', finalizedAt: new Date() }, 
            { new: true }
        ).populate('staff', 'name');
        
        if (!salary) return res.status(404).json({ message: "Salary not found" });
        
        res.json({ success: true, salary });
    } catch (err) {
        console.error("Finalize Salary Error:", err);
        res.status(500).json({ message: err.message });
    }
};

// DELETE /api/salaries/:salaryId
exports.deleteSalary = async (req, res) => {
    try {
        const { salaryId } = req.params;
        const salary = await Salary.findById(salaryId);
        
        if (!salary) return res.status(404).json({ message: "Salary not found" });
        if (salary.status === 'finalized') {
            return res.status(400).json({ message: "Cannot delete a finalized salary record." });
        }

        await Salary.findByIdAndDelete(salaryId);
        res.json({ success: true, message: "Salary deleted successfully" });
    } catch (err) {
        console.error("Delete Salary Error:", err);
        res.status(500).json({ message: err.message });
    }
};