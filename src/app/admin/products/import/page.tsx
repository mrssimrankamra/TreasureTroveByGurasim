"use client";

import { useState } from "react";
import { Upload, FileSpreadsheet, ArrowLeft, CheckCircle2, AlertCircle } from "lucide-react";
import Link from "next/link";
import Papa from "papaparse";

export default function ImportProductsPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any[]>([]);
  const [status, setStatus] = useState<"idle" | "parsing" | "preview" | "importing" | "success">("idle");
  const [importedCount, setImportedCount] = useState(0);
  const [importErrors, setImportErrors] = useState<string[]>([]);

  const downloadTemplate = () => {
    const csv = [
      "name,slug,category,price,originalPrice,stock,shortDescription,description,material,careInstructions,images",
      '"Gold Hoop Earrings",gold-hoop-earrings,Earrings,799,999,10,"Everyday gold hoops","Lightweight anti-tarnish hoops.","Stainless steel","Wipe clean","https://res.cloudinary.com/your-cloud/image/upload/a.jpg|https://res.cloudinary.com/your-cloud/image/upload/b.jpg"',
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "products-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;
    
    setFile(uploadedFile);
    setStatus("parsing");

    Papa.parse(uploadedFile, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setPreview(results.data);
        setStatus("preview");
      },
      error: (error) => {
        console.error(error);
        alert("Failed to parse CSV file");
        setStatus("idle");
      }
    });
  };

  const handleImport = async () => {
    setStatus("importing");
    const errors: string[] = [];
    let created = 0;

    // Save each CSV row to the database through the admin products API
    for (const [index, row] of preview.entries()) {
      const rowLabel = `Row ${index + 2}${row.name ? ` (${row.name})` : ""}`;
      const price = Number(row.price);
      const stock = Number(row.stock);
      if (!row.name || !row.category || !Number.isFinite(price) || !Number.isFinite(stock)) {
        errors.push(`${rowLabel}: name, category, price and stock are required`);
        continue;
      }

      try {
        const res = await fetch("/api/admin/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: row.name,
            slug: row.slug || undefined,
            category: row.category,
            price: Math.round(price),
            originalPrice: row.originalPrice ? Math.round(Number(row.originalPrice)) : null,
            stock: Math.round(stock),
            description: row.description || "",
            shortDescription: row.shortDescription || "",
            material: row.material || null,
            careInstructions: row.careInstructions || null,
            images: String(row.images || "").split("|").map((s: string) => s.trim()).filter(Boolean),
            isNew: true,
          }),
        });
        if (res.ok) {
          created++;
        } else {
          const data = await res.json().catch(() => ({}));
          errors.push(`${rowLabel}: ${data.error || "failed"}`);
        }
      } catch {
        errors.push(`${rowLabel}: network error`);
      }
    }

    setImportedCount(created);
    setImportErrors(errors);
    setStatus("success");
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/admin/products" className="p-2 border border-gray-200 rounded-md hover:bg-gray-50 transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-500" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Import Products</h1>
          <p className="text-gray-500 mt-1">Upload a CSV file to add multiple products at once.</p>
        </div>
      </div>

      {status === "idle" || status === "parsing" ? (
        <div className="bg-white p-8 rounded-lg border border-gray-200 shadow-sm text-center">
          <div className="max-w-md mx-auto">
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-12 hover:bg-gray-50 transition-colors relative">
              <input 
                type="file" 
                accept=".csv" 
                onChange={handleFileUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <FileSpreadsheet className="w-12 h-12 mx-auto text-gray-400 mb-4" />
              <p className="text-sm font-medium text-gray-900">Click to upload CSV file</p>
              <p className="text-xs text-gray-500 mt-1">or drag and drop</p>
            </div>
            
            <div className="mt-8 flex items-center justify-between p-4 bg-blue-50 rounded-md border border-blue-100 text-left">
              <div className="flex gap-3">
                <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0" />
                <div>
                  <h4 className="text-sm font-medium text-blue-900">Need a template?</h4>
                  <p className="text-xs text-blue-700 mt-1">Download our sample CSV to see the required format.</p>
                </div>
              </div>
              <button type="button" onClick={downloadTemplate} className="text-sm font-medium text-blue-700 hover:underline">Download</button>
            </div>
          </div>
        </div>
      ) : null}

      {status === "importing" && (
        <div className="bg-white p-12 rounded-lg border border-gray-200 shadow-sm text-center text-gray-500">
          Importing {preview.length} products… please keep this page open.
        </div>
      )}

      {status === "preview" && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-6 border-b border-gray-200 flex items-center justify-between bg-gray-50/50">
            <div>
              <h2 className="text-lg font-medium text-gray-900">Import Preview</h2>
              <p className="text-sm text-gray-500 mt-1">{preview.length} products detected in {file?.name}</p>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={() => setStatus("idle")} className="btn-secondary px-4 py-2 text-sm">Cancel</button>
              <button onClick={handleImport} className="btn-primary px-4 py-2 text-sm">Import {preview.length} Products</button>
            </div>
          </div>
          
          <div className="overflow-x-auto max-h-[500px]">
            <table className="w-full text-sm text-left whitespace-nowrap">
              <thead className="text-xs text-gray-500 uppercase bg-gray-50 sticky top-0 border-b border-gray-200 shadow-sm">
                <tr>
                  {Object.keys(preview[0] || {}).map((key) => (
                    <th key={key} className="px-6 py-4 font-medium">{key}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {preview.slice(0, 10).map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50 transition-colors">
                    {Object.values(row).map((val: any, j) => (
                      <td key={j} className="px-6 py-4 truncate max-w-xs">{val}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.length > 10 && (
            <div className="p-4 border-t border-gray-200 text-center text-sm text-gray-500">
              Showing first 10 rows. {preview.length - 10} more rows will be imported.
            </div>
          )}
        </div>
      )}

      {status === "success" && (
        <div className="bg-white p-12 rounded-lg border border-gray-200 shadow-sm text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-medium text-gray-900 mb-2">Import Finished</h2>
          <p className="text-gray-500 mb-8">
            Imported {importedCount} of {preview.length} products into your catalog.
          </p>
          {importErrors.length > 0 && (
            <div className="text-left max-w-xl mx-auto mb-8 p-4 bg-red-50 border border-red-100 rounded-md text-sm text-red-700 space-y-1">
              {importErrors.map((err, i) => <p key={i}>{err}</p>)}
            </div>
          )}
          <Link href="/admin/products" className="btn-primary">
            View Products
          </Link>
        </div>
      )}
    </div>
  );
}
