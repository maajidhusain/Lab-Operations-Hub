import { useState } from "react";
import {
  useListProducts,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  getListProductsQueryKey,
  type Product,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Package, Plus, Pencil, Trash2 } from "lucide-react";

type FormState = {
  name: string;
  category: string;
  material: string;
  defaultTurnaroundDays: string;
  basePrice: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  category: "",
  material: "",
  defaultTurnaroundDays: "7",
  basePrice: "",
};

export function Products() {
  const { data: products, isLoading } = useListProducts();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });

  const createProduct = useCreateProduct({
    mutation: {
      onSuccess: () => {
        invalidate();
        toast({ title: "Product created", description: form.name });
        closeDialog();
      },
      onError: (err) =>
        toast({
          title: "Could not create product",
          description: err instanceof Error ? err.message : "Unknown error",
          variant: "destructive",
        }),
    },
  });

  const updateProduct = useUpdateProduct({
    mutation: {
      onSuccess: () => {
        invalidate();
        toast({ title: "Product updated", description: form.name });
        closeDialog();
      },
      onError: (err) =>
        toast({
          title: "Could not update product",
          description: err instanceof Error ? err.message : "Unknown error",
          variant: "destructive",
        }),
    },
  });

  const deleteProduct = useDeleteProduct({
    mutation: {
      onSuccess: () => {
        invalidate();
        toast({ title: "Product deleted", description: deleteTarget?.name ?? "" });
        setDeleteTarget(null);
      },
      onError: (err) => {
        const msg = err instanceof Error ? err.message : "Unknown error";
        toast({
          title: "Could not delete product",
          description: msg.includes("409") || msg.toLowerCase().includes("in use")
            ? "This product is used by one or more cases."
            : msg,
          variant: "destructive",
        });
        setDeleteTarget(null);
      },
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      category: p.category,
      material: p.material,
      defaultTurnaroundDays: String(p.defaultTurnaroundDays),
      basePrice: String(p.basePrice),
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const turnaround = parseInt(form.defaultTurnaroundDays, 10);
    const price = parseFloat(form.basePrice);
    if (
      !form.name.trim() ||
      !form.category.trim() ||
      !form.material.trim() ||
      !Number.isFinite(turnaround) ||
      turnaround < 1 ||
      turnaround > 90 ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      toast({
        title: "Check the form",
        description: "Name, category, material, valid turnaround (1-90), and price (≥ 0) are required.",
        variant: "destructive",
      });
      return;
    }
    const body = {
      name: form.name.trim(),
      category: form.category.trim(),
      material: form.material.trim(),
      defaultTurnaroundDays: turnaround,
      basePrice: price,
    };
    if (editing) {
      updateProduct.mutate({ id: editing.id, data: body });
    } else {
      createProduct.mutate({ data: body });
    }
  };

  const submitting = createProduct.isPending || updateProduct.isPending;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Package className="h-7 w-7 text-primary" /> Products
          </h1>
          <p className="text-muted-foreground mt-1">
            The catalog of restorations your lab offers. Used as the basis for case pricing and turnaround.
          </p>
        </div>
        <Button onClick={openCreate} data-testid="button-new-product" size="lg">
          <Plus className="h-4 w-4 mr-2" /> New product
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Catalog</CardTitle>
          <CardDescription>
            {products?.length ?? 0} product{products?.length === 1 ? "" : "s"} in your catalog
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : !products || products.length === 0 ? (
            <div className="p-10 text-center text-muted-foreground">
              <Package className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="font-medium">No products yet.</p>
              <p className="text-sm mt-1">Create your first product to start pricing cases.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40">
                  <tr className="text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-6 py-3 font-semibold">Name</th>
                    <th className="px-6 py-3 font-semibold">Category</th>
                    <th className="px-6 py-3 font-semibold">Material</th>
                    <th className="px-6 py-3 font-semibold text-right">Turnaround</th>
                    <th className="px-6 py-3 font-semibold text-right">Base price</th>
                    <th className="px-6 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id} className="border-b last:border-b-0 hover:bg-muted/30 transition-colors" data-testid={`row-product-${p.id}`}>
                      <td className="px-6 py-3 font-medium">{p.name}</td>
                      <td className="px-6 py-3">
                        <Badge variant="outline" className="font-normal">{p.category}</Badge>
                      </td>
                      <td className="px-6 py-3 text-muted-foreground">{p.material}</td>
                      <td className="px-6 py-3 text-right font-mono text-xs">
                        {p.defaultTurnaroundDays} days
                      </td>
                      <td className="px-6 py-3 text-right font-mono">
                        ${p.basePrice.toFixed(2)}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEdit(p)}
                            data-testid={`button-edit-product-${p.id}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(p)}
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            data-testid={`button-delete-product-${p.id}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit product" : "New product"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Changes apply to new cases. Existing cases keep their original price."
                : "Add a new restoration type to your catalog."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="product-name">Name</Label>
              <Input
                id="product-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Layered Zirconia Crown"
                required
                data-testid="input-product-name"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="product-category">Category</Label>
                <Input
                  id="product-category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="e.g. crown, bridge, implant"
                  required
                  data-testid="input-product-category"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-material">Material</Label>
                <Input
                  id="product-material"
                  value={form.material}
                  onChange={(e) => setForm({ ...form, material: e.target.value })}
                  placeholder="e.g. zirconia, e.max, PFM"
                  required
                  data-testid="input-product-material"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="product-turnaround">Turnaround (days)</Label>
                <Input
                  id="product-turnaround"
                  type="number"
                  min={1}
                  max={90}
                  value={form.defaultTurnaroundDays}
                  onChange={(e) => setForm({ ...form, defaultTurnaroundDays: e.target.value })}
                  required
                  data-testid="input-product-turnaround"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-price">Base price (USD)</Label>
                <Input
                  id="product-price"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.basePrice}
                  onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
                  placeholder="e.g. 185.00"
                  required
                  data-testid="input-product-price"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={closeDialog} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} data-testid="button-save-product">
                {submitting ? "Saving…" : editing ? "Save changes" : "Create product"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This product will be removed from your catalog. If any case currently uses it, the deletion will be blocked.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteProduct.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteTarget && deleteProduct.mutate({ id: deleteTarget.id })}
              disabled={deleteProduct.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-product"
            >
              {deleteProduct.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
