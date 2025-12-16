// Add this to your reports.js after profit-loss route
router.get('/sales-analytics', protect, async (req, res) => {
  try {
    const { period = 'monthly' } = req.query;
    
    let groupStage;
    if (period === 'weekly') {
      groupStage = {
        $dateToString: { format: "%Y-%U", date: "$saleDate" }
      };
    } else {
      groupStage = {
        $dateToString: { format: "%Y-%m", date: "$saleDate" }
      };
    }

    const analytics = await Sale.aggregate([
      {
        $match: {
          status: 'completed'
        }
      },
      {
        $group: {
          _id: groupStage,
          totalSales: { $sum: '$finalAmount' },
          totalTransactions: { $sum: 1 },
          totalItems: { 
            $sum: { 
              $reduce: {
                input: "$items",
                initialValue: 0,
                in: { $add: ["$$value", "$$this.quantity"] }
              }
            }
          }
        }
      },
      { $sort: { '_id': 1 } },
      { $limit: period === 'weekly' ? 8 : 12 }
    ]);

    res.json({
      success: true,
      data: analytics
    });

  } catch (error) {
    console.error('Error fetching sales analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching sales analytics: ' + error.message
    });
  }
});