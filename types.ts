export interface InventoryItem {
  id: string;
  name: string;
  description: string;
  brand: string;
  model: string;
  initialStock: number;
  currentStock: number;
}

export interface Loan {
  id: string;
  itemId: string;
  itemName: string;
  teacherName: string;
  quantity: number;
  loanDate: Date;
  returnDate?: Date;
}

export interface DeletedItemLog extends InventoryItem {
  deletionDate: Date;
  deletedBy: string;
}