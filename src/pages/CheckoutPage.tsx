import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import {
  doc,
  getDoc,
  increment,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatMoney, generateSafeDocId, sanitizeText } from '../lib/validation';
import type { MarketplaceCurrency } from '../types/kulzbeat';

interface VerifiedCheckoutResponse {
  orderNumber: string;
  currency: MarketplaceCurrency;
  subtotalCents: number;
  platformCommissionCents: number;
  commissionRatePercent: number;
  paymentMethod: 'paystack' | 'stripe' | 'test_verification';
  paymentMode: 'live_verified' | 'sandbox_verified';
  providerReference: string;
  paymentReceiptSignature: string;
  items: Array<{
    productId: string;
    productTitle: string;
    producerUid: string;
    producerName: string;
    artworkUrl: string;
    masterFileKey: string;
    masterFormat: string;
    licenceId: string;
    licenceName: string;
    isExclusive: boolean;
    usageTerms: string;
    currency: MarketplaceCurrency;
    priceCents: number;
    commissionCents: number;
    producerNetCents: number;
    entitlementSignature: string;
  }>;
}

export const CheckoutPage: React.FC = () => {
  const { user, isEmailVerified } = useAuth();
  const { cartItems, removeFromCart, clearCart, marketplaceSettings, refreshMarketplace } =
    useMarketplace();

  const [paymentMethod, setPaymentMethod] = useState<'test_verification' | 'paystack' | 'stripe'>(
    'test_verification',
  );
  const [paymentReference, setPaymentReference] = useState('');
  const [liveProviders, setLiveProviders] = useState({ paystack: false, stripe: false });
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<{
    orderId: string;
    orderNumber: string;
    paymentMode: string;
    currency: MarketplaceCurrency;
    subtotalCents: number;
    downloads: Array<{
      downloadId: string;
      orderItemId: string;
      productTitle: string;
      licenceName: string;
    }>;
  } | null>(null);
  const [certificateHtml, setCertificateHtml] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/marketplace/health')
      .then((r) => r.json())
      .then((json: { paymentProviders?: { paystack?: boolean; stripe?: boolean } }) => {
        if (json.paymentProviders) {
          setLiveProviders({
            paystack: Boolean(json.paymentProviders.paystack),
            stripe: Boolean(json.paymentProviders.stripe),
          });
        }
      })
      .catch(() => {});
  }, []);

  const cartCurrency: MarketplaceCurrency =
    cartItems[0]?.currency || marketplaceSettings.defaultCurrency || 'USD';
  const cartSubtotalCents = cartItems.reduce((sum, item) => sum + item.priceCents, 0);
  const containsSampleItem = cartItems.some((item) => item.productId.startsWith('sample-mkt-'));

  const handleCheckout = async () => {
    if (!auth.currentUser || !user || !isEmailVerified) {
      setError('Please sign in with a verified email address to complete your order.');
      return;
    }
    if (cartItems.length === 0) return;

    setProcessing(true);
    setError(null);
    try {
      const token = await auth.currentUser.getIdToken();
      const verifyRes = await fetch('/api/marketplace/checkout/prepare-and-verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: cartItems.map((i) => ({ productId: i.productId, licenceId: i.licenceId })),
          paymentMethod,
          paymentReference: paymentReference.trim(),
        }),
      });

      const verifyJson = (await verifyRes.json()) as VerifiedCheckoutResponse & { error?: string };
      if (!verifyRes.ok) {
        throw new Error(verifyJson.error || 'Server payment verification failed.');
      }

      const orderId = generateSafeDocId('ord');
      const paymentId = generateSafeDocId('pay');
      const batch = writeBatch(db);
      const buyerDisplay = sanitizeText(user.displayName || 'Artist Buyer', 120);
      const buyerEmail = sanitizeText(user.email || '', 254);

      batch.set(doc(db, 'orders', orderId), {
        orderNumber: verifyJson.orderNumber,
        buyerUid: user.uid,
        buyerName: buyerDisplay,
        buyerEmail,
        currency: verifyJson.currency,
        subtotalCents: verifyJson.subtotalCents,
        platformCommissionCents: verifyJson.platformCommissionCents,
        commissionRatePercent: verifyJson.commissionRatePercent,
        paymentMethod: verifyJson.paymentMethod,
        paymentMode: verifyJson.paymentMode,
        paymentStatus: 'verified',
        paymentReceiptSignature: verifyJson.paymentReceiptSignature,
        itemCount: verifyJson.items.length,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'payments', paymentId), {
        orderId,
        buyerUid: user.uid,
        provider: verifyJson.paymentMethod,
        providerReference: verifyJson.providerReference,
        currency: verifyJson.currency,
        amountCents: verifyJson.subtotalCents,
        status: 'verified',
        paymentMode: verifyJson.paymentMode,
        verificationSignature: verifyJson.paymentReceiptSignature,
        createdAt: serverTimestamp(),
      });

      const downloadRecords: Array<{
        downloadId: string;
        orderItemId: string;
        productTitle: string;
        licenceName: string;
      }> = [];

      const producerCountDeltas: Record<string, number> = {};

      for (const item of verifyJson.items) {
        const orderItemId = generateSafeDocId('oitem');
        const commissionId = generateSafeDocId('comm');
        const earningId = generateSafeDocId('earn');
        const downloadId = generateSafeDocId('dl');

        batch.set(doc(db, 'orderItems', orderItemId), {
          orderId,
          orderNumber: verifyJson.orderNumber,
          buyerUid: user.uid,
          buyerDisplayName: buyerDisplay,
          producerUid: item.producerUid,
          producerName: item.producerName,
          productId: item.productId,
          productTitle: item.productTitle,
          licenceName: item.licenceName,
          isExclusive: item.isExclusive,
          usageTerms: item.usageTerms,
          currency: item.currency,
          priceCents: item.priceCents,
          commissionCents: item.commissionCents,
          producerNetCents: item.producerNetCents,
          entitlementSignature: item.entitlementSignature,
          status: 'completed',
          createdAt: serverTimestamp(),
        });

        batch.set(doc(db, 'platformCommissions', commissionId), {
          orderId,
          orderItemId,
          buyerUid: user.uid,
          producerUid: item.producerUid,
          grossCents: item.priceCents,
          commissionRatePercent: verifyJson.commissionRatePercent,
          commissionCents: item.commissionCents,
          currency: item.currency,
          status: 'recorded',
          createdAt: serverTimestamp(),
        });

        batch.set(doc(db, 'producerEarnings', earningId), {
          orderId,
          orderItemId,
          buyerUid: user.uid,
          producerUid: item.producerUid,
          productId: item.productId,
          productTitle: item.productTitle,
          grossCents: item.priceCents,
          commissionCents: item.commissionCents,
          netCents: item.producerNetCents,
          currency: item.currency,
          payoutStatus: 'held_pending_settlement',
          createdAt: serverTimestamp(),
        });

        batch.set(doc(db, 'downloads', downloadId), {
          orderId,
          orderItemId,
          buyerUid: user.uid,
          producerUid: item.producerUid,
          producerName: item.producerName,
          productId: item.productId,
          productTitle: item.productTitle,
          artworkUrl: item.artworkUrl || '',
          masterFileKey: item.masterFileKey,
          masterFormat: item.masterFormat,
          licenceName: item.licenceName,
          isExclusive: item.isExclusive,
          usageTerms: item.usageTerms,
          entitlementSignature: item.entitlementSignature,
          downloadCount: 0,
          revoked: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.update(doc(db, 'marketplaceProducts', item.productId), {
          salesCount: increment(1),
          ...(item.isExclusive
            ? { exclusiveSold: true, isExclusiveAvailable: false }
            : {}),
          updatedAt: serverTimestamp(),
        });

        producerCountDeltas[item.producerUid] = (producerCountDeltas[item.producerUid] || 0) + 1;
        downloadRecords.push({
          downloadId,
          orderItemId,
          productTitle: item.productTitle,
          licenceName: item.licenceName,
        });
      }

      for (const [prodUid, delta] of Object.entries(producerCountDeltas)) {
        const prodSnap = await getDoc(doc(db, 'producerProfiles', prodUid));
        if (prodSnap.exists()) {
          batch.update(doc(db, 'producerProfiles', prodUid), {
            totalSalesCount: increment(delta),
            updatedAt: serverTimestamp(),
          });
        }
      }

      batch.set(doc(db, 'shoppingCarts', user.uid), {
        userUid: user.uid,
        items: [],
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
      }

      await Promise.all([clearCart(), refreshMarketplace()]);
      setCompletedOrder({
        orderId,
        orderNumber: verifyJson.orderNumber,
        paymentMode: verifyJson.paymentMode,
        currency: verifyJson.currency,
        subtotalCents: verifyJson.subtotalCents,
        downloads: downloadRecords,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadMaster = async (downloadId: string, filenameBase: string) => {
    if (!auth.currentUser) return;
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch('/api/marketplace/download', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ downloadId }),
      });
      if (!res.ok) {
        const errJson = (await res.json()) as { error?: string };
        throw new Error(errJson.error || 'Download failed.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filenameBase.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-master`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const handleOpenCertificate = async (orderId: string, orderItemId: string) => {
    if (!auth.currentUser) return;
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch(`/api/marketplace/licence-certificate/${orderId}/${orderItemId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { html?: string; error?: string };
      if (!res.ok || !json.html) throw new Error(json.error || 'Could not load certificate.');
      setCertificateHtml(json.html);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open licence certificate.');
    }
  };

  if (completedOrder) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="rounded-2xl fluent-card border-emerald-500/40 p-8">
          <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-7 w-7" />
            <div>
              <p className="text-xs font-mono font-semibold uppercase tracking-wider">
                Order Verified ({completedOrder.paymentMode.replace('_', ' ')})
              </p>
              <h1 className="font-display text-2xl font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                Order {completedOrder.orderNumber} Confirmed
              </h1>
            </div>
          </div>

          <p className="mt-4 text-sm text-[#475569] dark:text-slate-300">
            Total Paid:{' '}
            <strong className="tabular-nums text-[#1A1A1A] dark:text-[#F5F5F5]">
              {formatMoney(completedOrder.subtotalCents, completedOrder.currency)}
            </strong>
            . Your secure master files and order-linked licence certificates are ready below and saved in your Artist Dashboard.
          </p>

          <div className="mt-6 space-y-3">
            {completedOrder.downloads.map((dl) => (
              <div
                key={dl.downloadId}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-900/10 bg-[#F3F6FA] p-4 sm:flex-row sm:items-center dark:border-white/10 dark:bg-[#1C1C1C]"
              >
                <div>
                  <p className="font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">{dl.productTitle}</p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">{dl.licenceName}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadMaster(dl.downloadId, dl.productTitle)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl fluent-btn-primary px-4 py-2 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Master
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleOpenCertificate(completedOrder.orderId, dl.orderItemId)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-900/15 px-3 py-2 text-xs font-semibold text-[#1A1A1A] hover:border-[#0078D4]/40 dark:border-white/15 dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]/40"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Licence Certificate
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/artist"
              className="rounded-xl fluent-btn-primary px-5 py-2.5 text-sm font-semibold min-h-[42px] inline-flex items-center"
            >
              Open Artist Download Library
            </Link>
            <Link
              to="/market"
              className="rounded-xl fluent-card px-5 py-2.5 text-sm font-semibold text-[#1A1A1A] hover:border-[#0078D4]/40 dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]/40 min-h-[42px] inline-flex items-center"
            >
              Continue Exploring Beats
            </Link>
          </div>
        </div>

        {certificateHtml && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="relative h-[85vh] w-full max-w-3xl overflow-hidden rounded-2xl fluent-card">
              <div className="flex items-center justify-between border-b border-slate-900/10 bg-[#F3F6FA] px-4 py-3 text-xs text-[#1A1A1A] dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5]">
                <span className="font-bold">Official Kulzbeat Licence Certificate</span>
                <button
                  type="button"
                  onClick={() => setCertificateHtml(null)}
                  className="rounded-lg bg-slate-900/10 px-3 py-1 font-semibold hover:bg-slate-900/20 dark:bg-white/10 dark:hover:bg-white/20"
                >
                  Close
                </button>
              </div>
              <iframe
                title="Licence Certificate"
                srcDoc={certificateHtml}
                className="h-full w-full border-0 bg-white"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="mb-8 flex items-center justify-between border-b border-slate-900/10 pb-6 dark:border-white/10">
        <div>
          <p className="text-xs font-mono font-semibold uppercase tracking-[0.2em] text-[#0078D4] dark:text-[#50B0F0]">
            Kulzbeat Track Market Checkout
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-[#1A1A1A] dark:text-[#F5F5F5]">
            Your Cart &amp; Licensing Checkout
          </h1>
        </div>
        <Link
          to="/market"
          className="text-sm font-semibold text-[#0078D4] hover:underline dark:text-[#50B0F0]"
        >
          Add More Beats
        </Link>
      </div>

      {cartItems.length === 0 ? (
        <div className="rounded-2xl fluent-card p-12 text-center">
          <ShoppingBag className="mx-auto h-10 w-10 text-[#64748B]" />
          <h2 className="mt-4 font-display text-lg font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
            Your Cart is Empty
          </h2>
          <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
            Explore beats on the Track Market and select a licence tier to add to your cart.
          </p>
          <Link
            to="/market"
            className="mt-6 inline-flex min-h-[44px] items-center rounded-xl fluent-btn-primary px-6 py-2.5 text-sm font-semibold"
          >
            Browse Track Market
          </Link>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Cart Items */}
          <div className="space-y-4 lg:col-span-7">
            {containsSampleItem && (
              <div className="rounded-xl border border-[#0078D4]/30 bg-[#0078D4]/10 p-4 text-xs text-[#0F6CBD] dark:border-[#50B0F0]/35 dark:bg-[#50B0F0]/10 dark:text-[#50B0F0]">
                Your cart includes a local preview sample item. To complete live purchases cleanly, either purchase live approved producer beats or have Admin seed the sample catalogue into Firestore in Admin Dashboard.
              </div>
            )}

            {cartItems.map((item) => (
              <div
                key={`${item.productId}-${item.licenceId}`}
                className="flex items-center justify-between gap-4 rounded-2xl fluent-card p-4"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#1C1C1C]">
                    {item.artworkUrl && (
                      <img
                        src={item.artworkUrl}
                        alt={item.productTitle}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <Link
                      to={`/market/${item.productId}`}
                      className="block truncate font-bold text-[#1A1A1A] hover:text-[#0078D4] dark:text-[#F5F5F5] dark:hover:text-[#50B0F0] transition-colors"
                    >
                      {item.productTitle}
                    </Link>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      by {item.producerName} · {item.licenceName}
                      {item.isExclusive ? ' (EXCLUSIVE)' : ''}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">{item.includedFormats}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-bold tabular-nums text-[#0078D4] dark:text-[#50B0F0]">
                    {formatMoney(item.priceCents, item.currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void removeFromCart(item.productId, item.licenceId)}
                    aria-label={`Remove ${item.productTitle}`}
                    className="rounded-lg p-2 text-[#64748B] hover:bg-red-500/10 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Order Summary & Payment Verification */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl fluent-card p-6">
              <h2 className="font-display text-lg font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                Order Summary
              </h2>

              <div className="mt-4 space-y-2 border-y border-slate-900/10 py-4 text-sm dark:border-white/10">
                <div className="flex justify-between">
                  <span className="text-[#64748B] dark:text-slate-400">Items ({cartItems.length})</span>
                  <span className="font-semibold tabular-nums text-[#1A1A1A] dark:text-[#F5F5F5]">
                    {formatMoney(cartSubtotalCents, cartCurrency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B] dark:text-slate-400">Digital Delivery &amp; Licence Certificate</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Included
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-base font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                  <span>Total</span>
                  <span className="text-[#0078D4] tabular-nums dark:text-[#50B0F0]">
                    {formatMoney(cartSubtotalCents, cartCurrency)}
                  </span>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  Payment Verification Method
                </label>

                <div className="space-y-2">
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-900/10 bg-[#F3F6FA] p-3 text-xs dark:border-white/10 dark:bg-[#1C1C1C]">
                    <input
                      type="radio"
                      name="paymethod"
                      checked={paymentMethod === 'test_verification'}
                      onChange={() => setPaymentMethod('test_verification')}
                      className="mt-0.5 accent-[#0078D4] dark:accent-[#50B0F0]"
                    />
                    <div>
                      <span className="font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                        Sandbox Test Payment Verification
                      </span>
                      <p className="mt-0.5 text-[#64748B] dark:text-slate-400">
                        Server-verified test order mode when live Paystack/Stripe secret keys are not configured.
                      </p>
                    </div>
                  </label>

                  {liveProviders.paystack && (
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-900/10 bg-[#F3F6FA] p-3 text-xs dark:border-white/10 dark:bg-[#1C1C1C]">
                      <input
                        type="radio"
                        name="paymethod"
                        checked={paymentMethod === 'paystack'}
                        onChange={() => setPaymentMethod('paystack')}
                        className="mt-0.5 accent-[#0078D4] dark:accent-[#50B0F0]"
                      />
                      <div>
                        <span className="font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                          Paystack Verified Reference
                        </span>
                        <p className="mt-0.5 text-[#64748B] dark:text-slate-400">Live Paystack transaction verification.</p>
                      </div>
                    </label>
                  )}

                  {liveProviders.stripe && (
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-900/10 bg-[#F3F6FA] p-3 text-xs dark:border-white/10 dark:bg-[#1C1C1C]">
                      <input
                        type="radio"
                        name="paymethod"
                        checked={paymentMethod === 'stripe'}
                        onChange={() => setPaymentMethod('stripe')}
                        className="mt-0.5 accent-[#0078D4] dark:accent-[#50B0F0]"
                      />
                      <div>
                        <span className="font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
                          Stripe Verified Intent
                        </span>
                        <p className="mt-0.5 text-[#64748B] dark:text-slate-400">Live Stripe PaymentIntent verification.</p>
                      </div>
                    </label>
                  )}
                </div>

                {paymentMethod !== 'test_verification' && (
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="Enter gateway transaction reference / intent ID"
                    className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5]"
                  />
                )}
              </div>

              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {!user || !isEmailVerified ? (
                <Link
                  to={`/auth?mode=login&next=${encodeURIComponent('/checkout')}`}
                  className="mt-6 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl fluent-btn-primary px-5 py-3 text-sm font-semibold"
                >
                  <Lock className="h-4 w-4" />
                  Sign In &amp; Verify Email to Checkout
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => void handleCheckout()}
                  className="mt-6 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl fluent-btn-primary px-5 py-3 text-sm font-semibold disabled:opacity-60"
                >
                  <CreditCard className="h-4 w-4" />
                  {processing ? 'Verifying & Issuing Licences...' : 'Verify & Complete Order'}
                </button>
              )}

              <p className="mt-3 flex items-center gap-1.5 text-xs text-[#64748B] dark:text-slate-400">
                <ShieldCheck className="h-4 w-4 text-[#0078D4] dark:text-[#50B0F0]" />
                Prices, commission split, and download signatures are verified on the server.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
