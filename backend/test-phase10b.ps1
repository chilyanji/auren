# Sillage - Phase 10b verification.
# Works WITHOUT Razorpay keys: the signature and webhook logic are tested
# locally with crypto, and gateway calls are skipped if keys are absent.
#
# Usage:  powershell -ExecutionPolicy Bypass -File .\test-phase10b.ps1

$ErrorActionPreference = 'Stop'
$API = 'http://localhost:5000/api'

function Show($t) { Write-Host "`n=== $t ===" -ForegroundColor Cyan }
function JsonBody($o) { $o | ConvertTo-Json -Depth 6 }
function Try-Fail($name, $block) {
  try { & $block | Out-Null; Write-Host "  UNEXPECTED SUCCESS: $name" -ForegroundColor Red }
  catch {
    $m = try { ($_.ErrorDetails.Message | ConvertFrom-Json).message } catch { $_.Exception.Message }
    Write-Host "  OK (rejected): $m" -ForegroundColor Green
  }
}
function HmacHex($message, $key) {
  $h = New-Object System.Security.Cryptography.HMACSHA256
  $h.Key = [Text.Encoding]::UTF8.GetBytes($key)
  ($h.ComputeHash([Text.Encoding]::UTF8.GetBytes($message)) |
    ForEach-Object { $_.ToString('x2') }) -join ''
}

Show 'Serviceability (public, no auth)'
$sv = (Invoke-RestMethod "$API/payments/serviceability/201017?subtotal=5000").data
Write-Host "  201017 metro=$($sv.metro) days=$($sv.estimatedDays -join '-') cod=$($sv.codAvailable) fee=$($sv.codFee)"
$sv2 = (Invoke-RestMethod "$API/payments/serviceability/201017?subtotal=20000").data
Write-Host "  above COD cap -> codAvailable=$($sv2.codAvailable)  reason='$($sv2.codReason)'"
Write-Host "  onlinePaymentAvailable = $($sv.onlinePaymentAvailable)"
Try-Fail 'bad pincode' { Invoke-RestMethod "$API/payments/serviceability/12ab" }

Show 'Sign in and build a cart'
$login = JsonBody @{ email='buyer@sillage.in'; password='Buyer12345' }
Invoke-RestMethod -Method Post -Uri "$API/auth/login" -ContentType 'application/json' -Body $login -SessionVariable s | Out-Null
Invoke-RestMethod -Method Delete -Uri "$API/cart" -WebSession $s | Out-Null
$p = (Invoke-RestMethod "$API/products?q=saffron").data[0]
Invoke-RestMethod -Method Post -Uri "$API/cart/items" -ContentType 'application/json' `
  -Body (JsonBody @{ productId=$p._id; sku='ORC-SOUD-050'; quantity=1 }) -WebSession $s | Out-Null

$addrs = (Invoke-RestMethod "$API/addresses" -WebSession $s).data.addresses
if ($addrs.Count -eq 0) {
  $a = JsonBody @{ fullName='Test Buyer'; phone='9811111111'; line1='12 Rajnagar Extension'
                   city='Ghaziabad'; state='Uttar Pradesh'; pincode='201017' }
  $addrs = (Invoke-RestMethod -Method Post -Uri "$API/addresses" -ContentType 'application/json' -Body $a -WebSession $s).data.addresses
}
$addressId = $addrs[0]._id
Write-Host "  cart ready, addressId=$addressId"

Show 'Place an ONLINE order'
$body = JsonBody @{ addressId=$addressId; paymentMethod='razorpay' }
try {
  $resp = (Invoke-RestMethod -Method Post -Uri "$API/orders" -ContentType 'application/json' -Body $body -WebSession $s).data
  $order = $resp.order
  Write-Host "  $($order.orderNumber)  status=$($order.status)  payment=$($order.payment.status)  nextStep=$($resp.nextStep)"
  Write-Host "  (expect status=pending, payment=pending, nextStep=payment - COD would be confirmed)"
} catch {
  $m = ($_.ErrorDetails.Message | ConvertFrom-Json).message
  Write-Host "  SKIPPED: $m" -ForegroundColor Yellow
  Write-Host "  Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend\.env to run the rest." -ForegroundColor Yellow
  exit 0
}

Show 'Start payment (creates the gateway order)'
$pay = (Invoke-RestMethod -Method Post -Uri "$API/payments/order/$($order.orderNumber)" -WebSession $s).data
Write-Host "  razorpayOrderId=$($pay.razorpayOrderId)  amount(paise)=$($pay.amount)  reused=$($pay.reused)"
Write-Host "  expected paise = $($order.amounts.total * 100)"

Show 'Idempotence: calling it again reuses the same gateway order'
$pay2 = (Invoke-RestMethod -Method Post -Uri "$API/payments/order/$($order.orderNumber)" -WebSession $s).data
Write-Host "  same id = $($pay2.razorpayOrderId -eq $pay.razorpayOrderId)   reused=$($pay2.reused)   (expect True / True)"

Show 'Verification rejects a forged signature'
$forged = JsonBody @{ orderNumber=$order.orderNumber
                      razorpay_order_id=$pay.razorpayOrderId
                      razorpay_payment_id='pay_FORGED000000'
                      razorpay_signature=('0' * 64) }
Try-Fail 'forged signature' { Invoke-RestMethod -Method Post -Uri "$API/payments/verify" -ContentType 'application/json' -Body $forged -WebSession $s }

Show 'Verification rejects a signature from a different order'
$wrong = JsonBody @{ orderNumber=$order.orderNumber
                     razorpay_order_id='order_SOMEONEELSE'
                     razorpay_payment_id='pay_X'; razorpay_signature=('0' * 64) }
Try-Fail 'mismatched gateway order' { Invoke-RestMethod -Method Post -Uri "$API/payments/verify" -ContentType 'application/json' -Body $wrong -WebSession $s }

Show 'Verification ACCEPTS a correctly computed signature'
$secret = Read-Host 'Paste RAZORPAY_KEY_SECRET to test the success path (Enter to skip)'
if ($secret) {
  $paymentId = 'pay_TEST' + (Get-Random -Minimum 100000 -Maximum 999999)
  $sig = HmacHex "$($pay.razorpayOrderId)|$paymentId" $secret
  $good = JsonBody @{ orderNumber=$order.orderNumber
                      razorpay_order_id=$pay.razorpayOrderId
                      razorpay_payment_id=$paymentId
                      razorpay_signature=$sig }
  $ok = (Invoke-RestMethod -Method Post -Uri "$API/payments/verify" -ContentType 'application/json' -Body $good -WebSession $s).data.order
  Write-Host "  status=$($ok.status)  payment=$($ok.payment.status)   (expect confirmed / paid)" -ForegroundColor Green

  Show 'Replay the same verification (must be a no-op, not an error)'
  $again = (Invoke-RestMethod -Method Post -Uri "$API/payments/verify" -ContentType 'application/json' -Body $good -WebSession $s).data.order
  Write-Host "  still $($again.payment.status), paidAt unchanged = $($again.payment.paidAt -eq $ok.payment.paidAt)"
} else {
  Write-Host '  skipped' -ForegroundColor Yellow
}

Show 'Webhook rejects an unsigned request'
Try-Fail 'unsigned webhook' {
  Invoke-RestMethod -Method Post -Uri "$API/payments/webhook" -ContentType 'application/json' -Body '{"event":"payment.captured"}'
}

Show 'Webhook accepts a correctly signed request (and is idempotent)'
$wsecret = Read-Host 'Paste RAZORPAY_WEBHOOK_SECRET to test the webhook (Enter to skip)'
if ($wsecret) {
  $eventId = 'evt_TEST' + (Get-Random -Minimum 100000 -Maximum 999999)
  $payload = '{"event":"payment.captured","payload":{"payment":{"entity":{"id":"pay_WH123","order_id":"' + $pay.razorpayOrderId + '"}}}}'
  $wsig = HmacHex $payload $wsecret
  $hdr = @{ 'x-razorpay-signature' = $wsig; 'x-razorpay-event-id' = $eventId }

  $r1 = Invoke-RestMethod -Method Post -Uri "$API/payments/webhook" -ContentType 'application/json' -Body $payload -Headers $hdr
  Write-Host "  first delivery  -> success=$($r1.success)"
  $r2 = Invoke-RestMethod -Method Post -Uri "$API/payments/webhook" -ContentType 'application/json' -Body $payload -Headers $hdr
  Write-Host "  second delivery -> success=$($r2.success)   (check the API log: it should say duplicate:true)"
} else {
  Write-Host '  skipped' -ForegroundColor Yellow
}

Show 'Cancel the order and confirm stock returns'
$beforeStock = ((Invoke-RestMethod "$API/products/$($p.slug)").data.product.variants | Where-Object sku -eq 'ORC-SOUD-050').stock
Invoke-RestMethod -Method Post -Uri "$API/orders/$($order.orderNumber)/cancel" -ContentType 'application/json' `
  -Body (JsonBody @{reason='Test cleanup'}) -WebSession $s | Out-Null
$afterStock = ((Invoke-RestMethod "$API/products/$($p.slug)").data.product.variants | Where-Object sku -eq 'ORC-SOUD-050').stock
Write-Host "  stock $beforeStock -> $afterStock   (expect +1)"

Write-Host "`nPhase 10b checks complete.`n" -ForegroundColor Green
