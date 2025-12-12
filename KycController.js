const KYC = require('../models/KYC');
const User = require('../models/User');

// @desc    Submit KYC
// @route   POST /api/kyc/submit
// @access  Private
exports.submitKYC = async (req, res) => {
  try {
    const {
      fullName,
      dateOfBirth,
      nationality,
      address,
      documentType,
      documentNumber,
      documents
    } = req.body;

    // Check if KYC already exists
    let kyc = await KYC.findOne({ userId: req.user.id });

    if (kyc && kyc.status === 'approved') {
      return res.status(400).json({
        success: false,
        message: 'KYC already verified'
      });
    }

    if (kyc && kyc.status === 'under_review') {
      return res.status(400).json({
        success: false,
        message: 'KYC is under review'
      });
    }

    // Create or update KYC
    if (kyc) {
      kyc.fullName = fullName;
      kyc.dateOfBirth = dateOfBirth;
      kyc.nationality = nationality;
      kyc.address = address;
      kyc.documentType = documentType;
      kyc.documentNumber = documentNumber;
      kyc.documents = documents;
      kyc.status = 'pending';
      kyc.submittedAt = Date.now();
      kyc.updatedAt = Date.now();
      await kyc.save();
    } else {
      kyc = await KYC.create({
        userId: req.user.id,
        fullName,
        dateOfBirth,
        nationality,
        address,
        documentType,
        documentNumber,
        documents
      });
    }

    // Update user KYC status
    await User.findByIdAndUpdate(req.user.id, {
      kycStatus: 'pending'
    });

    res.status(201).json({
      success: true,
      message: 'KYC submitted successfully. Under review.',
      kyc
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get KYC status
// @route   GET /api/kyc/status
// @access  Private
exports.getKYCStatus = async (req, res) => {
  try {
    const kyc = await KYC.findOne({ userId: req.user.id });

    if (!kyc) {
      return res.status(404).json({
        success: false,
        message: 'KYC not found. Please submit KYC documents.'
      });
    }

    res.status(200).json({
      success: true,
      kyc: {
        status: kyc.status,
        submittedAt: kyc.submittedAt,
        verifiedAt: kyc.verifiedAt,
        rejectionReason: kyc.rejectionReason
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get all KYC details
// @route   GET /api/kyc/details
// @access  Private
exports.getKYCDetails = async (req, res) => {
  try {
    const kyc = await KYC.findOne({ userId: req.user.id });

    if (!kyc) {
      return res.status(404).json({
        success: false,
        message: 'KYC not found'
      });
    }

    res.status(200).json({
      success: true,
      kyc
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get all pending KYCs (Admin only)
// @route   GET /api/kyc/admin/pending
// @access  Private/Admin
exports.getPendingKYCs = async (req, res) => {
  try {
    const { limit = 50, skip = 0 } = req.query;

    const kycs = await KYC.find({ status: { $in: ['pending', 'under_review'] } })
      .populate('userId', 'email firstName lastName')
      .sort({ submittedAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip));

    const totalCount = await KYC.countDocuments({ status: { $in: ['pending', 'under_review'] } });

    res.status(200).json({
      success: true,
      count: kycs.length,
      total: totalCount,
      kycs
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Approve/Reject KYC (Admin only)
// @route   PUT /api/kyc/admin/review/:id
// @access  Private/Admin
exports.reviewKYC = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, rejectionReason } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be approved or rejected.'
      });
    }

    const kyc = await KYC.findById(id);

    if (!kyc) {
      return res.status(404).json({
        success: false,
        message: 'KYC not found'
      });
    }

    kyc.status = status;
    kyc.verifiedBy = req.user.id;
    kyc.verifiedAt = Date.now();
    kyc.updatedAt = Date.now();

    if (status === 'rejected' && rejectionReason) {
      kyc.rejectionReason = rejectionReason;
    }

    await kyc.save();

    // Update user KYC status
    await User.findByIdAndUpdate(kyc.userId, {
      kycStatus: status === 'approved' ? 'verified' : 'rejected'
    });

    res.status(200).json({
      success: true,
      message: `KYC ${status} successfully`,
      kyc
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};