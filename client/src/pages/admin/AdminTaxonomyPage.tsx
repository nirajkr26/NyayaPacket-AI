import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Tags,
  Scale,
  Plus,
  Search,
  Pencil,
  Trash2,
  Power,
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Briefcase,
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../../components/ui/Tabs";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "../../components/ui/Table";
import { Skeleton } from "../../components/ui/Skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../components/ui/Dialog";

interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  isActive: boolean;
  _count?: { cases: number };
}

interface AdminPracticeArea {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  _count?: { lawyers: number };
}

function toSlug(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function AdminTaxonomyPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("categories");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Category Modal State
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(null);
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catSlugEdited, setCatSlugEdited] = useState(false);
  const [catDesc, setCatDesc] = useState("");
  const [catActive, setCatActive] = useState(true);
  const [deletingCategory, setDeletingCategory] = useState<AdminCategory | null>(null);

  // Practice Area Modal State
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<AdminPracticeArea | null>(null);
  const [areaName, setAreaName] = useState("");
  const [areaSlug, setAreaSlug] = useState("");
  const [areaSlugEdited, setAreaSlugEdited] = useState(false);
  const [areaDesc, setAreaDesc] = useState("");
  const [deletingArea, setDeletingArea] = useState<AdminPracticeArea | null>(null);

  const { data: categories = [], isLoading: categoriesLoading } = useQuery<AdminCategory[]>({
    queryKey: ["admin-categories"],
    queryFn: async () => (await api.get<AdminCategory[]>("/admin/categories")).data || [],
  });

  const { data: practiceAreas = [], isLoading: areasLoading } = useQuery<AdminPracticeArea[]>({
    queryKey: ["admin-practice-areas"],
    queryFn: async () => (await api.get<AdminPracticeArea[]>("/admin/practice-areas")).data || [],
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
    queryClient.invalidateQueries({ queryKey: ["categories"] });
    queryClient.invalidateQueries({ queryKey: ["admin-practice-areas"] });
    queryClient.invalidateQueries({ queryKey: ["admin-metrics"] });
  };

  const notifySuccess = (msg: string) => {
    setActionError(null);
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(null), 3500);
  };

  // Category Mutations
  const saveCategoryMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      const payload = {
        name: catName.trim(),
        slug: (catSlug || toSlug(catName)).trim(),
        description: catDesc.trim() || null,
        isActive: catActive,
      };
      if (editingCategory) {
        return (await api.patch(`/admin/categories/${editingCategory.id}`, payload)).data;
      }
      return (await api.post("/admin/categories", payload)).data;
    },
    onSuccess: () => {
      setCategoryModalOpen(false);
      invalidateAll();
      notifySuccess(editingCategory ? "Dispute category updated." : "New dispute category created.");
    },
    onError: (err: any) => setActionError(err?.message || "Failed to save dispute category"),
  });

  const toggleCategoryMutation = useMutation({
    mutationFn: async (cat: AdminCategory) => {
      setActionError(null);
      return (await api.patch(`/admin/categories/${cat.id}`, { isActive: !cat.isActive })).data;
    },
    onSuccess: () => {
      invalidateAll();
      notifySuccess("Category visibility updated.");
    },
    onError: (err: any) => setActionError(err?.message || "Failed to update category status"),
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      setActionError(null);
      return (await api.delete(`/admin/categories/${id}`)).data;
    },
    onSuccess: () => {
      setDeletingCategory(null);
      invalidateAll();
      notifySuccess("Dispute category deleted.");
    },
    onError: (err: any) => {
      setDeletingCategory(null);
      setActionError(err?.message || "Failed to delete dispute category");
    },
  });

  // Practice Area Mutations
  const saveAreaMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      const payload = {
        name: areaName.trim(),
        slug: (areaSlug || toSlug(areaName)).trim(),
        description: areaDesc.trim() || null,
      };
      if (editingArea) {
        return (await api.patch(`/admin/practice-areas/${editingArea.id}`, payload)).data;
      }
      return (await api.post("/admin/practice-areas", payload)).data;
    },
    onSuccess: () => {
      setAreaModalOpen(false);
      invalidateAll();
      notifySuccess(editingArea ? "Practice area updated." : "New practice area created.");
    },
    onError: (err: any) => setActionError(err?.message || "Failed to save practice area"),
  });

  const deleteAreaMutation = useMutation({
    mutationFn: async (id: string) => {
      setActionError(null);
      return (await api.delete(`/admin/practice-areas/${id}`)).data;
    },
    onSuccess: () => {
      setDeletingArea(null);
      invalidateAll();
      notifySuccess("Practice area deleted.");
    },
    onError: (err: any) => {
      setDeletingArea(null);
      setActionError(err?.message || "Failed to delete practice area");
    },
  });

  const openCreateCategory = () => {
    setEditingCategory(null);
    setCatName("");
    setCatSlug("");
    setCatSlugEdited(false);
    setCatDesc("");
    setCatActive(true);
    setCategoryModalOpen(true);
  };

  const openEditCategory = (cat: AdminCategory) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatSlug(cat.slug);
    setCatSlugEdited(true);
    setCatDesc(cat.description || "");
    setCatActive(cat.isActive);
    setCategoryModalOpen(true);
  };

  const openCreateArea = () => {
    setEditingArea(null);
    setAreaName("");
    setAreaSlug("");
    setAreaSlugEdited(false);
    setAreaDesc("");
    setAreaModalOpen(true);
  };

  const openEditArea = (area: AdminPracticeArea) => {
    setEditingArea(area);
    setAreaName(area.name);
    setAreaSlug(area.slug);
    setAreaSlugEdited(true);
    setAreaDesc(area.description || "");
    setAreaModalOpen(true);
  };

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((c) => {
      if (statusFilter === "ACTIVE" && !c.isActive) return false;
      if (statusFilter === "INACTIVE" && c.isActive) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q)
      );
    });
  }, [categories, search, statusFilter]);

  const filteredAreas = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return practiceAreas;
    return practiceAreas.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        (a.description || "").toLowerCase().includes(q)
    );
  }, [practiceAreas, search]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="accent" size="sm" dot>
              Platform Taxonomy
            </Badge>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Categories &amp; Legal Taxonomy
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Create, configure, activate, or retire citizen dispute categories and advocate practice areas across the platform.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeTab === "categories" ? (
            <Button leftIcon={<Plus className="w-4 h-4" />} onClick={openCreateCategory}>
              New Dispute Category
            </Button>
          ) : (
            <Button leftIcon={<Plus className="w-4 h-4" />} onClick={openCreateArea}>
              New Practice Area
            </Button>
          )}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} variant="underline">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger
              value="categories"
              icon={<Tags className="w-4 h-4" />}
              badge={categories.length}
            >
              Dispute Categories
            </TabsTrigger>
            <TabsTrigger
              value="practice-areas"
              icon={<Scale className="w-4 h-4" />}
              badge={practiceAreas.length}
            >
              Advocate Practice Areas
            </TabsTrigger>
          </TabsList>

          <Input
            inputSize="sm"
            leftIcon={<Search />}
            placeholder="Search name, slug, or description..."
            containerClassName="w-full sm:w-72"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* TAB 1: DISPUTE CATEGORIES */}
        <TabsContent value="categories" className="space-y-4 pt-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(["ALL", "ACTIVE", "INACTIVE"] as const).map((f) => (
              <Button
                key={f}
                size="xs"
                variant={statusFilter === f ? "default" : "outline"}
                onClick={() => setStatusFilter(f)}
              >
                {f === "ALL"
                  ? `All (${categories.length})`
                  : f === "ACTIVE"
                    ? `Active (${categories.filter((c) => c.isActive).length})`
                    : `Inactive (${categories.filter((c) => !c.isActive).length})`}
              </Button>
            ))}
          </div>

          {categoriesLoading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} variant="card" className="h-16 w-full" />
              ))}
            </div>
          ) : filteredCategories.length === 0 ? (
            <Card variant="muted" className="border-dashed">
              <CardContent className="p-10 text-center space-y-3">
                <FolderOpen className="w-8 h-8 text-muted-foreground/60 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-foreground">No Dispute Categories Found</p>
                  <p className="text-xs text-muted-foreground">
                    Create a new dispute category to make it available in the Citizen Case Intake wizard.
                  </p>
                </div>
                <Button size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openCreateCategory}>
                  Create Category
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead align="right">Cases</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead align="right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCategories.map((cat) => {
                  const caseCount = cat._count?.cases ?? 0;
                  return (
                    <TableRow key={cat.id}>
                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="font-semibold text-foreground">{cat.name}</p>
                          <code className="text-[11px] font-mono text-muted-foreground">{cat.slug}</code>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-md">
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {cat.description || "No description provided."}
                        </p>
                      </TableCell>
                      <TableCell align="right" numeric>
                        {caseCount}
                      </TableCell>
                      <TableCell>
                        {cat.isActive ? (
                          <Badge variant="success" size="sm" dot>
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="neutral" size="sm">
                            Inactive
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell align="right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEditCategory(cat)}
                            aria-label={`Edit ${cat.name}`}
                            title="Edit category"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="xs"
                            leftIcon={<Power className="w-3 h-3" />}
                            onClick={() => toggleCategoryMutation.mutate(cat)}
                            isLoading={toggleCategoryMutation.isPending}
                          >
                            {cat.isActive ? "Deactivate" : "Activate"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            disabled={caseCount > 0}
                            onClick={() => setDeletingCategory(cat)}
                            aria-label={`Delete ${cat.name}`}
                            title={
                              caseCount > 0
                                ? `Cannot delete (${caseCount} linked cases)`
                                : "Delete category"
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        {/* TAB 2: PRACTICE AREAS */}
        <TabsContent value="practice-areas" className="space-y-4 pt-2">
          {areasLoading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} variant="card" className="h-16 w-full" />
              ))}
            </div>
          ) : filteredAreas.length === 0 ? (
            <Card variant="muted" className="border-dashed">
              <CardContent className="p-10 text-center space-y-3">
                <Briefcase className="w-8 h-8 text-muted-foreground/60 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-foreground">No Practice Areas Found</p>
                  <p className="text-xs text-muted-foreground">
                    Add advocate specializations used in Bar verification and the public directory.
                  </p>
                </div>
                <Button size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={openCreateArea}>
                  Create Practice Area
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Practice Area</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead align="right">Advocates</TableHead>
                  <TableHead align="right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAreas.map((area) => {
                  const lawyerCount = area._count?.lawyers ?? 0;
                  return (
                    <TableRow key={area.id}>
                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="font-semibold text-foreground">{area.name}</p>
                          <code className="text-[11px] font-mono text-muted-foreground">{area.slug}</code>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-md">
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {area.description || "No description provided."}
                        </p>
                      </TableCell>
                      <TableCell align="right" numeric>
                        {lawyerCount}
                      </TableCell>
                      <TableCell align="right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEditArea(area)}
                            aria-label={`Edit ${area.name}`}
                            title="Edit practice area"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            disabled={lawyerCount > 0}
                            onClick={() => setDeletingArea(area)}
                            aria-label={`Delete ${area.name}`}
                            title={
                              lawyerCount > 0
                                ? `Cannot delete (${lawyerCount} linked advocates)`
                                : "Delete practice area"
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </TabsContent>
      </Tabs>

      {/* Create / Edit Category Dialog */}
      <Dialog open={categoryModalOpen} onOpenChange={setCategoryModalOpen}>
        <DialogContent onClose={() => setCategoryModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? "Edit Dispute Category" : "Create Dispute Category"}
            </DialogTitle>
            <DialogDescription>
              Active categories appear immediately in the Citizen Case Intake wizard and AI triage prompts.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (catName.trim().length < 2) return;
              saveCategoryMutation.mutate();
            }}
            className="space-y-4"
          >
            <Input
              label="Category Name"
              required
              placeholder="e.g. Banking & Loan Recovery"
              value={catName}
              onChange={(e) => {
                const v = e.target.value;
                setCatName(v);
                if (!catSlugEdited) setCatSlug(toSlug(v));
              }}
            />
            <Input
              label="URL / System Slug"
              required
              placeholder="e.g. banking-loan-recovery"
              value={catSlug}
              onChange={(e) => {
                setCatSlugEdited(true);
                setCatSlug(toSlug(e.target.value));
              }}
              hint="Lowercase identifier used for routing and icon matching."
            />
            <Textarea
              label="Description"
              rows={3}
              placeholder="Describe the scope of disputes covered under this category..."
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
            />
            <label className="flex items-center gap-2.5 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={catActive}
                onChange={(e) => setCatActive(e.target.checked)}
                className="rounded border-input accent-accent"
              />
              <span>Active (visible to citizens during case intake)</span>
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCategoryModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={catName.trim().length < 2}
                isLoading={saveCategoryMutation.isPending}
              >
                {editingCategory ? "Save Changes" : "Create Category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Practice Area Dialog */}
      <Dialog open={areaModalOpen} onOpenChange={setAreaModalOpen}>
        <DialogContent onClose={() => setAreaModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editingArea ? "Edit Practice Area" : "Create Practice Area"}
            </DialogTitle>
            <DialogDescription>
              Practice areas classify Bar Council advocates in onboarding and the public directory.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (areaName.trim().length < 2) return;
              saveAreaMutation.mutate();
            }}
            className="space-y-4"
          >
            <Input
              label="Practice Area Name"
              required
              placeholder="e.g. Intellectual Property Law"
              value={areaName}
              onChange={(e) => {
                const v = e.target.value;
                setAreaName(v);
                if (!areaSlugEdited) setAreaSlug(toSlug(v));
              }}
            />
            <Input
              label="System Slug"
              required
              placeholder="e.g. intellectual-property"
              value={areaSlug}
              onChange={(e) => {
                setAreaSlugEdited(true);
                setAreaSlug(toSlug(e.target.value));
              }}
            />
            <Textarea
              label="Description"
              rows={3}
              placeholder="Describe the legal specialization..."
              value={areaDesc}
              onChange={(e) => setAreaDesc(e.target.value)}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAreaModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={areaName.trim().length < 2}
                isLoading={saveAreaMutation.isPending}
              >
                {editingArea ? "Save Changes" : "Create Practice Area"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Category Confirmation */}
      <Dialog open={!!deletingCategory} onOpenChange={(o) => !o && setDeletingCategory(null)}>
        <DialogContent size="sm" onClose={() => setDeletingCategory(null)}>
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Dispute Category?</DialogTitle>
            <DialogDescription>
              Remove <span className="font-semibold text-foreground">{deletingCategory?.name}</span> permanently? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingCategory(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              isLoading={deleteCategoryMutation.isPending}
              onClick={() => deletingCategory && deleteCategoryMutation.mutate(deletingCategory.id)}
            >
              Delete Category
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Practice Area Confirmation */}
      <Dialog open={!!deletingArea} onOpenChange={(o) => !o && setDeletingArea(null)}>
        <DialogContent size="sm" onClose={() => setDeletingArea(null)}>
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Practice Area?</DialogTitle>
            <DialogDescription>
              Remove <span className="font-semibold text-foreground">{deletingArea?.name}</span> permanently? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingArea(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              isLoading={deleteAreaMutation.isPending}
              onClick={() => deletingArea && deleteAreaMutation.mutate(deletingArea.id)}
            >
              Delete Practice Area
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
