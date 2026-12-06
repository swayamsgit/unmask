export const SAMPLES = [
  { id: 'kyc', label: 'bank KYC', text: 'Dear customer, your SBI KYC will expire today. Your account will be blocked within 2 hours. Click http://sbi-kyc-update.top/login to update. Approve the collect request of Rs 4,999 from kycverify@ybl. Call +91 98765 43210 immediately.' },
  { id: 'arrest', label: 'digital arrest', text: 'This is Inspector Verma from Mumbai Cyber Crime. A parcel booked with your Aadhaar has drugs and a case is registered against you.\nDo not disconnect this video call and do not tell your family.\nTo clear your name, transfer your savings to the RBI safe account for verification immediately.' },
  { id: 'job', label: 'job task', text: 'Part time job offer! Earn Rs 5,000 daily by liking YouTube videos. 1000 members already earned, screenshots in group. Join our Telegram group now, only 20 slots left. Pay a registration fee of Rs 999 to activate your account.' },
  { id: 'refund', label: 'fake refund', text: 'Your Amazon order refund of Rs 3,200 is pending. Install AnyDesk so our customer care executive can process the refund, then read out the 9 digit code.' },
  { id: 'otp', label: 'genuine OTP', text: 'Your OTP for login is 482913. Do not share this OTP with anyone. - HDFC Bank' },
  { id: 'alert', label: 'genuine bank alert', text: 'Rs 450.00 debited from A/c XX1234 on 06-12-26 at SWIGGY. If not you, call 1930 or your bank. - ICICI Bank' },
];

export const UPI_SAMPLES = [
  { id: 'refund', label: 'fake refund', input: 'upi://pay?pa=refund.sbi123@ybl&pn=SBI Refund Dept&am=4999&tn=urgent kyc fee&cu=INR', context: 'Customer care said to approve this request to receive my refund.' },
  { id: 'chai', label: 'tea stall', input: 'upi://pay?pa=chaiwala@okaxis&pn=Ramesh Tea Stall&am=40', context: '' },
  { id: 'mandate', label: 'auto-debit trap', input: 'upi://mandate?pa=winner.lucky@paytm&pn=Prize Dept&am=9999&recur=monthly', context: '' },
  { id: 'big', label: 'big amount', input: 'upi://pay?pa=ramesh@okaxis&pn=Ramesh Kumar&am=75000', context: '' },
];
